import { change, deriveMetrics, median, type Totals } from "./metrics";
import { daysSince, STAGE, isClosed, type Stage } from "./pipeline";
import { PLATFORM_NAME, type Platform } from "./attribution";
import { money, pct } from "./format";

export type Severity = "info" | "warning" | "critical";
export const SEVERITY_RANK: Record<string, number> = { critical: 0, warning: 1, info: 2 };
export const RULE_INFO = {
  budget_overspend: { label: "Campaign over budget", unit: "% over budget", windowed: true, help: "Spend in the window compared with daily budget × days." },
  cpl_increase: { label: "Cost per lead rising", unit: "% increase", windowed: true, help: "Cost per lead compared with the period before." },
  roas_below: { label: "ROAS below target", unit: "× ROAS", windowed: true, help: "Attributed revenue divided by spend, modeled sales included." },
  lead_volume_drop: { label: "Lead volume falling", unit: "% decrease", windowed: true, help: "All new leads per day compared with the period before." },
  conversion_decline: { label: "Win rate falling", unit: "% decrease", windowed: true, help: "Won ÷ closed deals compared with the period before." },
  deal_inactive: { label: "Deal inactive", unit: "days without activity", windowed: false, help: "Open deals nobody has touched." },
  below_benchmark: { label: "Campaign below benchmark", unit: "% below platform median CTR", windowed: true, help: "Click-through rate against the median of the same platform." },
  overdue_tasks: { label: "Client work overdue", unit: "overdue tasks", windowed: false, help: "Open delivery tasks past their due date." },
} as const;
export type RuleType = keyof typeof RULE_INFO;

export interface Rule { id: string; type: RuleType; threshold: number; window_days: number; severity: Severity }
export interface CampaignWindow { id: string; name: string; platform: Platform; status: string; daily_budget: number; current: Totals; baseline: Totals }
export interface RuleData {
  /** Length of the baseline period in days. The current period is rule.window_days long. */
  baselineDays: number;
  campaigns: CampaignWindow[];
  org: { current: { leads: number; won: number; lost: number }; baseline: { leads: number; won: number; lost: number } };
  deals: { id: string; title: string; stage: Stage; value: number; last_activity_at: string; owner: string | null }[];
  overdueTasks: { title: string; client: string | null; due_date: string }[];
  now: number;
}
export interface Finding {
  dedupe_key: string; severity: Severity; title: string; message: string;
  metrics: Record<string, number | null>; suggested_actions: string[]; link: string;
}
/** With fewer leads than this in a period, a percentage swing is noise. */
export const MIN_LEADS = 8;
const MIN_CLOSED = 5, MIN_IMPRESSIONS = 5000;

const less = (x: number) => Math.abs(x) < 0.005 ? "as many" : `${pct(Math.abs(x))} ${x < 0 ? "fewer" : "more"}`;

/** Pure: numbers in, findings out. Claude only ever explains what this returns. */
export function evaluateRule(rule: Rule, d: RuleData): Finding[] {
  const limit = rule.threshold / 100, days = rule.window_days;
  const out: Finding[] = [];
  const add = (key: string, f: Omit<Finding, "dedupe_key" | "severity">) => out.push({ ...f, dedupe_key: `${rule.type}:${key}`, severity: rule.severity });
  const live = d.campaigns.filter((c) => c.status === "active");
  const window = days === 1 ? "yesterday" : `over the last ${days} days`;

  switch (rule.type) {
    case "budget_overspend":
      for (const c of live) {
        const over = change(c.current.spend, c.daily_budget * days);
        if (over === null || over <= limit) continue;
        const leads = deriveMetrics(c.current).leads / days, usual = deriveMetrics(c.baseline).leads / d.baselineDays;
        const diff = change(leads, usual);
        add(c.id, {
          title: `${c.name} is over budget`, link: `/marketing/${c.id}`,
          message: `${c.name} spent ${pct(over)} more than its budget ${window} (${money(c.current.spend)} against ${money(c.daily_budget * days)})${diff !== null ? `, while generating ${less(diff)} leads per day ${Math.abs(diff) < 0.005 ? "as" : "than"} its previous ${d.baselineDays}-day average` : ""}.`,
          metrics: { spend: c.current.spend, budget: c.daily_budget * days, overspend: over, leads_per_day: leads, leads_per_day_before: usual, lead_change: diff },
          suggested_actions: ["Check the budget and bid settings in the ad platform", "Review targeting: is the audience wider than planned?", ...(diff !== null && diff < 0 ? ["Refresh the creative, spend is rising while leads fall"] : [])],
        });
      }
      break;
    case "cpl_increase":
      for (const c of live) {
        const now = deriveMetrics(c.current), was = deriveMetrics(c.baseline), up = change(now.cpl, was.cpl);
        if (up === null || up <= limit || was.leads < MIN_LEADS) continue;
        add(c.id, {
          title: `Cost per lead is up on ${c.name}`, link: `/marketing/${c.id}`,
          message: `${c.name} paid ${money(now.cpl)} per lead ${window}, ${pct(up)} more than the ${d.baselineDays} days before (${money(was.cpl)}).`,
          metrics: { cpl: now.cpl, cpl_before: was.cpl, increase: up, ctr: now.ctr, ctr_before: was.ctr, conversion_rate: now.conversionRate, conversion_rate_before: was.conversionRate },
          suggested_actions: [
            (change(now.ctr, was.ctr) ?? 0) < -0.1 ? "Click-through rate fell too: test new creative" : "Click-through rate held up: check the landing page and form",
            "Compare audience overlap and frequency with the period before", "Cap spend until cost per lead recovers"],
        });
      }
      break;
    case "roas_below":
      for (const c of live) {
        const now = deriveMetrics(c.current);
        if (now.roas === null || now.roas >= rule.threshold || c.current.spend < 500) continue;
        add(c.id, {
          title: `${c.name} is below target ROAS`, link: `/marketing/${c.id}`,
          message: `${c.name} returned ${now.roas.toFixed(2)}× on ${money(now.spend)} of spend ${window}. The target is ${rule.threshold}×.`,
          metrics: { roas: now.roas, target: rule.threshold, spend: now.spend, revenue: now.revenue, sales: now.sales },
          suggested_actions: ["Check lead quality with the closers before cutting budget", "Move budget to campaigns above target", "Allow for the sales cycle: recent leads may still close"],
        });
      }
      break;
    case "lead_volume_drop": {
      const now = d.org.current.leads / days, was = d.org.baseline.leads / d.baselineDays, diff = change(now, was);
      if (diff === null || -diff <= limit || d.org.baseline.leads < MIN_LEADS) break;
      add("org", {
        title: "Fewer leads are coming in", link: "/marketing",
        message: `New leads fell to ${now.toFixed(1)} per day ${window}, ${pct(-diff)} below the ${d.baselineDays} days before (${was.toFixed(1)} per day).`,
        metrics: { leads_per_day: now, leads_per_day_before: was, change: diff },
        suggested_actions: ["Check that forms and tracking still work", "Look for paused campaigns or exhausted budgets", "Warn sales so follow-up covers the gap"],
      });
      break;
    }
    case "conversion_decline": {
      const { current: a, baseline: b } = d.org, rate = (x: typeof a) => x.won / (x.won + x.lost);
      if (a.won + a.lost < MIN_CLOSED || b.won + b.lost < MIN_CLOSED) break;
      const diff = change(rate(a), rate(b));
      if (diff === null || -diff <= limit) break;
      add("org", {
        title: "Win rate is falling", link: "/sales/performance",
        message: `The team won ${pct(rate(a))} of closed deals ${window}, down from ${pct(rate(b))} in the ${d.baselineDays} days before.`,
        metrics: { win_rate: rate(a), win_rate_before: rate(b), change: diff, closed: a.won + a.lost },
        suggested_actions: ["Read the lost reasons for this period", "Review recent calls in Call Coaching", "Check whether lead quality changed by source"],
      });
      break;
    }
    case "deal_inactive": {
      const idle = d.deals.filter((x) => !isClosed(x.stage) && daysSince(x.last_activity_at, d.now) > rule.threshold).sort((a, b) => b.value - a.value);
      for (const x of idle.slice(0, 5)) {
        const n = daysSince(x.last_activity_at, d.now);
        add(x.id, {
          title: `${x.title} has gone quiet`, link: `/sales/deals/${x.id}`,
          message: `${money(x.value)} deal in ${STAGE[x.stage].label}, no activity for ${n} days. Owner: ${x.owner ?? "nobody"}.${idle.length > 5 ? ` One of ${idle.length} idle deals.` : ""}`,
          metrics: { value: x.value, days_inactive: n, idle_deals: idle.length },
          suggested_actions: [x.owner ? `Ask ${x.owner} for the next step` : "Assign an owner", "Schedule a follow-up, or close the deal as lost"],
        });
      }
      break;
    }
    case "below_benchmark":
      for (const c of live) {
        const peers = live.filter((p) => p.platform === c.platform && p.current.impressions >= MIN_IMPRESSIONS);
        const now = deriveMetrics(c.current).ctr, bench = median(peers.map((p) => deriveMetrics(p.current).ctr!));
        if (peers.length < 3 || c.current.impressions < MIN_IMPRESSIONS || now === null || bench === null) continue;
        const gap = change(now, bench);
        if (gap === null || -gap <= limit) continue;
        add(c.id, {
          title: `${c.name} is behind its benchmark`, link: `/marketing/${c.id}`,
          message: `${c.name} has a click-through rate of ${pct(now, 2)} ${window}, ${pct(-gap)} below the ${pct(bench, 2)} median of our ${PLATFORM_NAME[c.platform]} campaigns.`,
          metrics: { ctr: now, benchmark_ctr: bench, gap },
          suggested_actions: ["Test a new hook in the first line or first 3 seconds", "Borrow the angle of the best campaign on this platform"],
        });
      }
      break;
    case "overdue_tasks": {
      const n = d.overdueTasks.length;
      if (n < rule.threshold) break;
      const clients = [...new Set(d.overdueTasks.map((t) => t.client).filter(Boolean))];
      add("org", {
        title: `${n} client tasks are overdue`, link: "/intelligence",
        message: `${n} delivery tasks are past due for ${clients.slice(0, 3).join(", ")}${clients.length > 3 ? ` and ${clients.length - 3} more` : ""}. The oldest was due ${d.overdueTasks[0]!.due_date}.`,
        metrics: { overdue: n, clients: clients.length },
        suggested_actions: ["Agree new dates with the affected clients today", "Reassign work from overloaded team members"],
      });
    }
  }
  return out;
}
