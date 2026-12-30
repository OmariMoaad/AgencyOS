import "server-only";
import { lastDays, previousRange, today } from "@/domain/dates";
import { SEVERITY_RANK } from "@/domain/rules";
import type { Context } from "../http";
import { must } from "../supabase";
import { currentMonth, getMarketing } from "./marketing";
import { getSalesPerformance, listFollowUps } from "./sales";

/** Each block is null when the role may not see it, so the page simply has fewer sections. */
export async function getOverview(ctx: Context) {
  const { db } = ctx, can = (p: Context["permissions"][number]) => ctx.permissions.includes(p), range = lastDays(30);
  const [org, marketing, revenue, month, sales, quarter, followUps, alerts, tasks, documents] = await Promise.all([
    db.from("organizations").select("name, monthly_revenue_target, target_roas, target_cpl").single().then(must),
    can("marketing.read") ? getMarketing(db, range) : null,
    can("marketing.read") ? db.rpc("revenue_by_day", { p_from: previousRange(range).from, p_to: range.to }).then(must) : null,
    can("marketing.read") ? db.rpc("revenue_by_day", { p_from: currentMonth().from, p_to: today() }).then(must) : null,
    can("sales.read") ? getSalesPerformance(ctx, range) : null,
    can("sales.read") ? getSalesPerformance(ctx, lastDays(90)) : null,
    can("sales.read") ? listFollowUps(db) : null,
    can("bi.read") ? db.from("alerts").select("id, title, message, severity, link").eq("status", "open").order("severity").limit(20).then(must) : null,
    can("bi.read") ? db.from("tasks").select("id, title, client, assignee, status, due_date").neq("status", "done").order("due_date").limit(6).then(must) : null,
    db.from("documents").select("id, title, category, kind, created_at").eq("status", "ready").order("created_at", { ascending: false }).limit(5).then(must),
  ]);
  return {
    org, range, marketing: marketing && { totals: marketing.totals, previous: marketing.previousTotals, campaigns: marketing.campaigns.map(({ id, name, platform, totals }) => ({ id, name, platform, totals })) },
    revenue: revenue?.map((d) => ({ day: d.day, revenue: Number(d.revenue), leads: Number(d.new_leads), current: d.day >= range.from })) ?? null,
    monthRevenue: month ? month.reduce((s, d) => s + Number(d.revenue), 0) : null,
    sales: sales && { summary: sales.summary, steps: quarter!.steps, closers: sales.closers.slice(0, 4) }, followUps, tasks, documents,
    alerts: alerts?.sort((a, b) => SEVERITY_RANK[a.severity]! - SEVERITY_RANK[b.severity]!) ?? null,
  };
}
export type Overview = Awaited<ReturnType<typeof getOverview>>;
