import { DAY_MS } from "./dates";

export const STAGES = ["new_lead", "contacted", "qualified", "meeting_scheduled", "proposal_sent", "negotiation", "won", "lost"] as const;
export type Stage = (typeof STAGES)[number];
export const OPEN_STAGES = STAGES.slice(0, 6) as Stage[];

/** Default chance to win from each stage. Used for the weighted forecast only. */
export const STAGE: Record<Stage, { label: string; probability: number }> = {
  new_lead: { label: "New Lead", probability: 0.05 }, contacted: { label: "Contacted", probability: 0.1 },
  qualified: { label: "Qualified", probability: 0.25 }, meeting_scheduled: { label: "Meeting Scheduled", probability: 0.4 },
  proposal_sent: { label: "Proposal Sent", probability: 0.55 }, negotiation: { label: "Negotiation", probability: 0.75 },
  won: { label: "Won", probability: 1 }, lost: { label: "Lost", probability: 0 },
};
export const isClosed = (s: Stage) => s === "won" || s === "lost";

interface DealLike { stage: Stage; value: number; expected_close_date: string | null }

/** Open deals bucketed by expected month. Overdue dates roll into the current month. */
export function forecastByMonth(deals: DealLike[], today: string, months = 4) {
  const [y, m] = today.split("-").map(Number) as [number, number];
  const keys = Array.from({ length: months }, (_, i) => new Date(Date.UTC(y, m - 1 + i, 1)).toISOString().slice(0, 7));
  const rows = keys.map((month) => ({ month, total: 0, weighted: 0, deals: 0 }));
  for (const d of deals) {
    if (isClosed(d.stage) || !d.expected_close_date) continue;
    const month = d.expected_close_date.slice(0, 7);
    const row = month < keys[0]! ? rows[0] : rows.find((r) => r.month === month);
    if (!row) continue;
    row.total += d.value; row.weighted += d.value * STAGE[d.stage].probability; row.deals++;
  }
  return rows;
}

export interface FunnelRow { stage: Stage; reached: number; open_now: number; open_value: number; avg_days: number | null }

/** Stage to stage conversion, and the step that loses the largest share of deals. */
export function funnelSteps(rows: FunnelRow[]) {
  const ordered = STAGES.filter((s) => s !== "lost").map((s) => rows.find((r) => r.stage === s)!).filter(Boolean);
  const steps = ordered.map((r, i) => {
    const before = ordered[i - 1];
    return { ...r, conversion: before && before.reached > 0 ? r.reached / before.reached : null };
  });
  const worst = steps.reduce<(typeof steps)[number] | null>((w, s) => (s.conversion !== null && (!w || s.conversion < w.conversion!) ? s : w), null);
  return { steps, worst: worst && { to: worst.stage, from: STAGES[STAGES.indexOf(worst.stage) - 1]!, conversion: worst.conversion! } };
}

export const daysSince = (iso: string, now = Date.now()) => Math.floor((now - Date.parse(iso)) / DAY_MS);
export const STUCK_DAYS = 10;
export const isStuck = (d: { stage: Stage; last_activity_at: string }, now = Date.now()) => !isClosed(d.stage) && daysSince(d.last_activity_at, now) >= STUCK_DAYS;
