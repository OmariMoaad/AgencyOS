import "server-only";
import type { Platform } from "@/domain/attribution";
import { addDays, isoDay, previousRange, today, type Range } from "@/domain/dates";
import { emptyTotals, sumTotals, totalsSchema } from "@/domain/metrics";
import { must, type Db } from "../supabase";

/** Numeric columns can arrive as strings over PostgREST for large values, so rows are parsed. */
const toTotals = (row: object) => totalsSchema.parse(row);

export async function totalsBy(db: Db, group: "campaign" | "day", { from, to }: Range, f: { platform?: Platform; campaign?: string; org?: string } = {}) {
  const rows = must(await db.rpc("marketing_performance", { p_from: from, p_to: to, p_group: group, p_platform: f.platform, p_campaign: f.campaign, p_org: f.org }));
  return rows.map((r) => ({ campaign_id: r.campaign_id as string | null, day: r.day as string | null, ...toTotals(r) }));
}

export async function getMarketing(db: Db, range: Range, filter: { platform?: Platform; campaign?: string } = {}) {
  const before = previousRange(range);
  const [campaigns, current, previous, days, unattributed] = await Promise.all([
    db.from("campaigns").select("id, name, platform, objective, status, daily_budget, utm_campaign, started_on, ended_on").order("name").then(must),
    totalsBy(db, "campaign", range, filter), totalsBy(db, "campaign", before, filter), totalsBy(db, "day", range, filter),
    db.from("leads").select("id", { count: "exact", head: true }).is("campaign_id", null).gte("created_at", range.from).lt("created_at", addDays(range.to, 1)).then((r) => { must({ data: true, error: r.error }); return r.count ?? 0; }),
  ]);
  const pick = (rows: typeof current, id: string) => { const r = rows.find((x) => x.campaign_id === id); return r ? toTotals(r) : emptyTotals(); };
  return {
    range, previousRange: before, unattributedLeads: unattributed,
    totals: sumTotals(current), previousTotals: sumTotals(previous), days: days.map((d) => ({ day: d.day!, totals: toTotals(d) })),
    campaigns: campaigns.filter((c) => (!filter.platform || c.platform === filter.platform) && (!filter.campaign || c.id === filter.campaign))
      .map((c) => ({ ...c, totals: pick(current, c.id), previous: pick(previous, c.id) })),
  };
}
export type Marketing = Awaited<ReturnType<typeof getMarketing>>;

/** Clicks per campaign in the week before a lead arrived: the basis for modeled attribution. */
export async function campaignCandidates(db: Db, org: string, at = isoDay(new Date())) {
  const [campaigns, metrics] = await Promise.all([
    db.from("campaigns").select("id, platform, utm_campaign").eq("organization_id", org).then(must),
    db.from("marketing_metrics").select("campaign_id, clicks").eq("organization_id", org).gte("date", addDays(at, -7)).lte("date", at).then(must),
  ]);
  return campaigns.map((c) => ({ ...c, recentClicks: metrics.filter((m) => m.campaign_id === c.id).reduce((s, m) => s + m.clicks, 0) }));
}
export const currentMonth = (): Range => ({ from: today().slice(0, 8) + "01", to: today() });
