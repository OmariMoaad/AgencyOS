import "server-only";
import { addDays, lastDays, previousRange, today, type Range } from "@/domain/dates";
import { money, pct, times } from "@/domain/format";
import { change, deriveMetrics, emptyTotals, sumTotals } from "@/domain/metrics";
import { evaluateRule, SEVERITY_RANK, type Finding, type Rule, type RuleData } from "@/domain/rules";
import { aiEnabled, askText } from "../ai";
import type { Context } from "../http";
import { must, type Db } from "../supabase";
import { totalsBy } from "./marketing";

async function orgTotals(db: Db, r: Range, org: string) {
  const days = must(await db.rpc("revenue_by_day", { p_from: r.from, p_to: r.to, p_org: org }));
  const sum = { leads: 0, won: 0, lost: 0, revenue: 0 };
  for (const d of days) { sum.leads += Number(d.new_leads); sum.won += Number(d.won_deals); sum.lost += Number(d.lost_deals); sum.revenue += Number(d.revenue); }
  return sum;
}

async function loadRuleData(db: Db, org: string, windowDays: number): Promise<RuleData> {
  const range = lastDays(windowDays), baselineDays = Math.max(windowDays, 7);
  const baseline = { from: addDays(range.from, -baselineDays), to: addDays(range.from, -1) };
  const [campaigns, now, was, orgNow, orgWas, deals, tasks] = await Promise.all([
    db.from("campaigns").select("id, name, platform, status, daily_budget").eq("organization_id", org).then(must),
    totalsBy(db, "campaign", range, { org }), totalsBy(db, "campaign", baseline, { org }),
    orgTotals(db, range, org), orgTotals(db, baseline, org),
    db.from("deals").select("id, title, stage, value, last_activity_at, owner:profiles(full_name)").eq("organization_id", org).is("closed_at", null).limit(1000).then(must),
    db.from("tasks").select("title, client, due_date").eq("organization_id", org).neq("status", "done").lt("due_date", today()).order("due_date").then(must),
  ]);
  return {
    baselineDays, now: Date.now(), org: { current: orgNow, baseline: orgWas },
    campaigns: campaigns.map((c) => ({ ...c, current: now.find((x) => x.campaign_id === c.id) ?? emptyTotals(), baseline: was.find((x) => x.campaign_id === c.id) ?? emptyTotals() })),
    deals: deals.map((d) => ({ ...d, owner: d.owner?.full_name ?? null })), overdueTasks: tasks.map((t) => ({ ...t, due_date: t.due_date! })),
  };
}

/** Runs every enabled rule. `db` is the service client: alerts are system records. */
export async function runRules(db: Db, org: string) {
  const rules = must(await db.from("business_rules").select("id, type, threshold, window_days, severity").eq("organization_id", org).eq("enabled", true)) as Rule[];
  const cache = new Map<number, RuleData>(), findings: (Finding & { rule_id: string })[] = [];
  for (const rule of rules) {
    if (!cache.has(rule.window_days)) cache.set(rule.window_days, await loadRuleData(db, org, rule.window_days));
    findings.push(...evaluateRule(rule, cache.get(rule.window_days)!).map((f) => ({ ...f, rule_id: rule.id })));
  }
  const live = must(await db.from("alerts").select("id, dedupe_key").eq("organization_id", org).neq("status", "resolved"));
  const now = new Date().toISOString(), fresh = findings.filter((f) => !live.some((a) => a.dedupe_key === f.dedupe_key));
  for (const f of findings) {
    const known = live.find((a) => a.dedupe_key === f.dedupe_key);
    // New numbers make an old explanation wrong, so it is cleared.
    if (known) must(await db.from("alerts").update({ ...f, last_seen_at: now, explanation: null, explanation_mode: null }).eq("id", known.id).select("id"));
  }
  if (fresh.length) must(await db.from("alerts").insert(fresh.map((f) => ({ ...f, organization_id: org }))).select("id"));
  const gone = live.filter((a) => !findings.some((f) => f.dedupe_key === a.dedupe_key)).map((a) => a.id);
  if (gone.length) must(await db.from("alerts").update({ status: "resolved", resolved_at: now }).in("id", gone).select("id"));

  if (fresh.length) {
    const roles = must(await db.from("role_permissions").select("role_key").eq("permission_key", "bi.read")).map((r) => r.role_key);
    const people = must(await db.from("profiles").select("id").eq("organization_id", org).eq("is_active", true).in("role_key", roles));
    const first = fresh.find((f) => f.severity === "critical") ?? fresh[0]!;
    must(await db.from("notifications").insert(people.map((p) => ({ organization_id: org, user_id: p.id, title: fresh.length === 1 ? first.title : `${fresh.length} new alerts`, body: first.message, link: "/intelligence" }))).select("id"));
  }
  return { checked: rules.length, created: fresh.length, updated: findings.length - fresh.length, resolved: gone.length };
}

const EXPLAIN = `You explain business alerts to an agency manager. The numbers are already calculated and correct: use only those given, never add or estimate others.
In under 120 words: what it means, the most likely causes to check first (say they are possibilities, not facts), and the one action to take today. Plain text, no headings.`;

export async function explainAlert(ctx: Context, id: string) {
  const a = must(await ctx.db.from("alerts").select("title, message, metrics, suggested_actions").eq("id", id).single());
  const live = aiEnabled();
  const explanation = live ? await askText(EXPLAIN, [{ role: "user", content: JSON.stringify(a) }])
    : `${a.message} Start with this: ${a.suggested_actions[0] ?? "review the numbers"}. ${a.suggested_actions[1] ? `Then: ${a.suggested_actions[1]}.` : ""}`;
  return must(await ctx.db.from("alerts").update({ explanation, explanation_mode: live ? "claude" : "demo" }).eq("id", id).select("id, explanation, explanation_mode").single());
}

export async function buildReportMetrics(db: Db, org: string, range: Range) {
  const before = previousRange(range);
  const [campaigns, now, was, orgNow, orgWas, alerts] = await Promise.all([
    db.from("campaigns").select("id, name").eq("organization_id", org).then(must), totalsBy(db, "campaign", range, { org }), totalsBy(db, "campaign", before, { org }),
    orgTotals(db, range, org), orgTotals(db, before, org),
    db.from("alerts").select("title, severity").eq("organization_id", org).neq("status", "resolved").then(must),
  ]);
  const a = deriveMetrics(sumTotals(now)), b = deriveMetrics(sumTotals(was));
  const ranked = now.map((r) => ({ name: campaigns.find((c) => c.id === r.campaign_id)?.name ?? "Unknown", ...deriveMetrics(r) })).filter((c) => c.spend > 0 && c.cpl !== null).sort((x, y) => x.cpl! - y.cpl!);
  const brief = (c?: (typeof ranked)[number]) => (c ? { name: c.name, cpl: c.cpl, leads: c.leads, spend: c.spend } : null);
  return {
    spend: { now: a.spend, before: b.spend, change: change(a.spend, b.spend) }, leads: { now: orgNow.leads, before: orgWas.leads, change: change(orgNow.leads, orgWas.leads) },
    revenue: { now: orgNow.revenue, before: orgWas.revenue, change: change(orgNow.revenue, orgWas.revenue) }, won: { now: orgNow.won, before: orgWas.won, change: change(orgNow.won, orgWas.won) },
    cpl: { now: a.cpl, before: b.cpl, change: change(a.cpl, b.cpl) }, roas: { now: a.roas, before: b.roas, change: change(a.roas, b.roas) },
    best_campaign: brief(ranked[0]), worst_campaign: brief(ranked.at(-1)), open_alerts: alerts.sort((a, b) => SEVERITY_RANK[a.severity]! - SEVERITY_RANK[b.severity]!).map((x) => x.title),
  };
}
export type ReportMetrics = Awaited<ReturnType<typeof buildReportMetrics>>;

const dir = (x: number | null) => (x === null ? "with no earlier period to compare" : `${x >= 0 ? "up" : "down"} ${pct(Math.abs(x))}`);
const REPORT = `You write short performance summaries for an agency's managers. Use only the numbers in the JSON, never calculate new ones and never invent causes.
"change" is the relative change against the period before. Write 90 to 140 words of plain text: the headline first, then what stands out, then what to do next.`;

export async function generateReport(db: Db, org: string, period: "daily" | "weekly") {
  const range = lastDays(period === "daily" ? 1 : 7), m = await buildReportMetrics(db, org, range), live = aiEnabled();
  const summary = live ? await askText(REPORT, [{ role: "user", content: JSON.stringify({ period, range, ...m }) }]) : [
    `The team closed ${m.won.now} deals worth ${money(m.revenue.now)}, ${dir(m.revenue.change)} on the ${period === "daily" ? "day" : "week"} before.`,
    `Ad spend was ${money(m.spend.now)} (${dir(m.spend.change)}) for ${m.leads.now} new leads (${dir(m.leads.change)}). Cost per lead was ${money(m.cpl.now)} and ROAS ${times(m.roas.now)}.`,
    m.best_campaign && m.worst_campaign ? `${m.best_campaign.name} had the lowest cost per lead at ${money(m.best_campaign.cpl)}, ${m.worst_campaign.name} the highest at ${money(m.worst_campaign.cpl)}.` : "",
    m.open_alerts.length ? `${m.open_alerts.length} alerts are open. First to check: ${m.open_alerts[0]}.` : "No alerts are open.",
  ].filter(Boolean).join(" ");
  return must(await db.from("reports").upsert({ organization_id: org, period, period_start: range.from, period_end: range.to, metrics: m, summary, mode: live ? "claude" : "demo", created_at: new Date().toISOString() }, { onConflict: "organization_id,period,period_start" }).select("id").single());
}
