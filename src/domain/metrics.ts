import { z } from "zod";

/** Raw sums, as returned by the marketing_performance() database function. */
export const totalsSchema = z.object({
  impressions: z.number(), clicks: z.number(), spend: z.number(), registrations: z.number(), platform_conversions: z.number(),
  leads_measured: z.number(), leads_modeled: z.number(),
  sales_measured: z.number(), sales_modeled: z.number(),
  revenue_measured: z.number(), revenue_modeled: z.number(),
});
export type Totals = z.infer<typeof totalsSchema>;

/** "measured": only leads proven by a campaign UTM. "all": adds modeled estimates. */
export type AttributionView = "measured" | "all";

export const emptyTotals = (): Totals => ({
  impressions: 0, clicks: 0, spend: 0, registrations: 0, platform_conversions: 0, leads_measured: 0, leads_modeled: 0,
  sales_measured: 0, sales_modeled: 0, revenue_measured: 0, revenue_modeled: 0,
});

export function sumTotals(rows: Totals[]): Totals {
  const sum = emptyTotals();
  for (const row of rows) for (const key of Object.keys(sum) as (keyof Totals)[]) sum[key] += row[key];
  return sum;
}

/** A ratio with nothing to divide by is unknown (null), not zero. */
const ratio = (a: number, b: number) => (b > 0 ? a / b : null);

export function deriveMetrics(t: Totals, view: AttributionView = "all") {
  const all = view === "all";
  const leads = t.leads_measured + (all ? t.leads_modeled : 0);
  const sales = t.sales_measured + (all ? t.sales_modeled : 0);
  const revenue = t.revenue_measured + (all ? t.revenue_modeled : 0);
  return {
    impressions: t.impressions, clicks: t.clicks, spend: t.spend, registrations: t.registrations, leads, sales, revenue,
    ctr: ratio(t.clicks, t.impressions),
    cpc: ratio(t.spend, t.clicks),
    cpm: ratio(t.spend * 1000, t.impressions),
    conversionRate: ratio(leads, t.clicks),
    cpl: ratio(t.spend, leads),
    cac: ratio(t.spend, sales),
    roas: ratio(revenue, t.spend),
  };
}
export type Derived = ReturnType<typeof deriveMetrics>;

/** Relative change. Null when there is no baseline to compare with. */
export const change = (now: number | null, before: number | null) =>
  now === null || before === null || before === 0 ? null : (now - before) / before;

export function median(values: number[]): number | null {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b), mid = s.length >> 1;
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}
