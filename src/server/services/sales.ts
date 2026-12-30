import "server-only";
import { z } from "zod";
import { attribute, parseTracking } from "@/domain/attribution";
import { today, type Range } from "@/domain/dates";
import { forecastByMonth, funnelSteps, isClosed, STAGES, type Stage } from "@/domain/pipeline";
import { AppError, type Context } from "../http";
import { must, serviceClient, type Db } from "../supabase";
import { campaignCandidates } from "./marketing";

const DEAL = "id, title, stage, value, expected_close_date, closed_at, last_activity_at, stage_changed_at, created_at, lost_reason, owner_id, owner:profiles(full_name), contact:contacts(full_name, company), lead:leads(attribution, campaign:campaigns(name, platform))";

/** Open deals plus the ones closed in the last 30 days: what belongs on a board. */
export async function listDeals(db: Db) {
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
  return must(await db.from("deals").select(DEAL).or(`closed_at.is.null,closed_at.gte.${since}`).order("last_activity_at", { ascending: false }).limit(1000));
}
export type DealRow = Awaited<ReturnType<typeof listDeals>>[number];

export async function getDeal(db: Db, id: string) {
  const deal = must(await db.from("deals").select(`id, title, stage, value, expected_close_date, closed_at, last_activity_at, stage_changed_at, created_at, lost_reason, owner_id, owner:profiles(full_name), contact:contacts(*), lead:leads(*, campaign:campaigns(id, name, platform))`).eq("id", id).single());
  const [activities, history, calls] = await Promise.all([
    db.from("deal_activities").select("id, type, body, due_at, completed_at, created_at, author:profiles(full_name)").eq("deal_id", id).order("created_at", { ascending: false }).limit(200).then(must),
    db.from("deal_stage_history").select("to_stage, changed_at").eq("deal_id", id).order("changed_at").then(must),
    db.from("sales_calls").select("id, title, called_at").eq("deal_id", id).order("called_at", { ascending: false }).then(must),
  ]);
  return { ...deal, activities, history, calls };
}

export const newDealSchema = z.object({
  title: z.string().trim().min(1, "Give the deal a name").max(160), value: z.number("Enter an amount").min(0).max(10_000_000),
  contact_name: z.string().trim().min(1, "Who is the contact?").max(120), contact_email: z.union([z.literal(""), z.email("Enter a valid email")]),
  company: z.string().trim().max(120), owner_id: z.uuid().nullable(), expected_close_date: z.union([z.literal(""), z.iso.date()]),
  landing_url: z.union([z.literal(""), z.url("Paste the full address, starting with https://")]), self_reported_source: z.string().trim().max(120),
});
export type NewDeal = z.infer<typeof newDealSchema>;

export async function createDeal(ctx: Context, d: NewDeal) {
  const { db, orgId: organization_id } = ctx, email = d.contact_email.toLowerCase() || null;
  const existing = email ? must({ ...(await db.from("contacts").select("id").eq("email", email).limit(1)) })[0] : undefined;
  const contact = existing ?? must(await db.from("contacts").insert({ organization_id, full_name: d.contact_name, email, company: d.company || null }).select("id").single());
  const tracking = { ...parseTracking(d.landing_url), self_reported_source: d.self_reported_source || null };
  // Closers cannot read click volumes, so the server looks them up for the attribution model.
  const attribution = attribute(tracking, await campaignCandidates(serviceClient(), organization_id));
  const lead = must(await db.from("leads").insert({ organization_id, contact_id: contact.id, source: "manual", landing_url: d.landing_url || null, ...tracking, ...attribution }).select("id").single());
  const deal = must(await db.from("deals").insert({ organization_id, title: d.title, value: d.value, contact_id: contact.id, lead_id: lead.id, owner_id: d.owner_id, expected_close_date: d.expected_close_date || null }).select("id").single());
  if (d.owner_id && d.owner_id !== ctx.userId) await notify(organization_id, [d.owner_id], `New deal assigned: ${d.title}`, `${ctx.name} assigned this deal to you.`, `/sales/deals/${deal.id}`);
  return { ...deal, attribution };
}

export const updateDealSchema = z.object({
  stage: z.enum(STAGES), lost_reason: z.string().trim().min(1, "Say why the deal was lost").max(300),
  value: z.number().min(0).max(10_000_000), owner_id: z.uuid().nullable(), expected_close_date: z.iso.date().nullable(),
}).partial().refine((v) => Object.keys(v).length > 0, "Nothing to change").refine((v) => v.stage !== "lost" || v.lost_reason, "Say why the deal was lost");

export async function updateDeal(ctx: Context, id: string, patch: z.infer<typeof updateDealSchema>) {
  const rows = must(await ctx.db.from("deals").update(patch).eq("id", id).select("id, title, owner_id"));
  if (!rows[0]) throw new AppError(404, "Deal not found");
  if (patch.owner_id && patch.owner_id !== ctx.userId) await notify(ctx.orgId, [patch.owner_id], `Deal assigned: ${rows[0].title}`, `${ctx.name} assigned this deal to you.`, `/sales/deals/${id}`);
  return rows[0];
}

export const activitySchema = z.object({ type: z.enum(["note", "call", "email", "meeting", "follow_up"]), body: z.string().trim().min(1, "Write something first").max(4000), due_at: z.iso.datetime().nullable() })
  .refine((a) => a.type !== "follow_up" || a.due_at, { message: "Pick a date for the reminder", path: ["due_at"] });

export const addActivity = async (ctx: Context, dealId: string, a: z.infer<typeof activitySchema>) =>
  must(await ctx.db.from("deal_activities").insert({ ...a, due_at: a.type === "follow_up" ? a.due_at : null, deal_id: dealId, organization_id: ctx.orgId, author_id: ctx.userId }).select("id").single());

export async function listFollowUps(db: Db, limit = 8) {
  return must(await db.from("deal_activities").select("id, body, due_at, deal:deals!inner(id, title, owner:profiles(full_name))").eq("type", "follow_up").is("completed_at", null).order("due_at").limit(limit));
}

export async function getSalesPerformance(ctx: Context, { from, to }: Range) {
  const { db } = ctx, end = `${to}T23:59:59.999Z`;
  const [funnel, open, closed, team] = await Promise.all([
    db.rpc("stage_funnel", { p_from: from, p_to: to }).then(must),
    // shortcut: reads at most 1000 open and 1000 closed deals, move the sums into SQL past that.
    db.from("deals").select("id, title, stage, value, expected_close_date, owner_id, last_activity_at").is("closed_at", null).limit(1000).then(must),
    db.from("deals").select("stage, value, owner_id, lost_reason, created_at, closed_at").gte("closed_at", from).lte("closed_at", end).limit(1000).then(must),
    db.from("profiles").select("id, full_name").eq("role_key", "sales").order("full_name").then(must),
  ]);
  const seesAll = ctx.permissions.includes("sales.read_all");
  const closers = team.filter((p) => seesAll || p.id === ctx.userId).map((p) => {
    const mine = closed.filter((d) => d.owner_id === p.id), won = mine.filter((d) => d.stage === "won"), pipeline = open.filter((d) => d.owner_id === p.id);
    const revenue = won.reduce((s, d) => s + d.value, 0);
    return {
      id: p.id, name: p.full_name, won: won.length, lost: mine.length - won.length, revenue, win_rate: mine.length ? won.length / mine.length : null,
      average_deal: won.length ? revenue / won.length : null, open_deals: pipeline.length, open_value: pipeline.reduce((s, d) => s + d.value, 0),
      average_days: won.length ? won.reduce((s, d) => s + (Date.parse(d.closed_at!) - Date.parse(d.created_at)) / 86_400_000, 0) / won.length : null,
    };
  }).sort((a, b) => b.revenue - a.revenue);
  const won = closed.filter((d) => d.stage === "won"), reasons = new Map<string, number>();
  for (const d of closed) if (d.lost_reason) reasons.set(d.lost_reason, (reasons.get(d.lost_reason) ?? 0) + 1);
  return {
    ...funnelSteps(funnel.map((r) => ({ ...r, stage: r.stage as Stage, avg_days: r.avg_days }))),
    forecast: forecastByMonth(open, today()), closers,
    lostReasons: [...reasons].map(([reason, count]) => ({ reason, count })).sort((a, b) => b.count - a.count),
    summary: { won: won.length, lost: closed.length - won.length, revenue: won.reduce((s, d) => s + d.value, 0), win_rate: closed.length ? won.length / closed.length : null, open_deals: open.length, open_value: open.filter((d) => !isClosed(d.stage)).reduce((s, d) => s + d.value, 0) },
  };
}
export type SalesPerformance = Awaited<ReturnType<typeof getSalesPerformance>>;

/** Notifications are written by the system, never directly by a user. */
export async function notify(organization_id: string, users: string[], title: string, body: string, link: string) {
  if (users.length) must(await serviceClient().from("notifications").insert(users.map((user_id) => ({ organization_id, user_id, title, body, link }))).select("id"));
}
