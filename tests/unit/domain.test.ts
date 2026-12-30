import { describe, expect, it } from "vitest";
import { attribute, parseTracking, type CampaignCandidate } from "@/domain/attribution";
import { chunkText, chunkTranscript } from "@/domain/chunking";
import { CATEGORIES, demoAssessment, measureCall, overallScore, validateAssessment, type Category } from "@/domain/coaching";
import { lastDays, previousRange } from "@/domain/dates";
import { change, deriveMetrics, emptyTotals, median } from "@/domain/metrics";
import { forecastByMonth, funnelSteps, STAGES } from "@/domain/pipeline";
import { evaluateRule, type CampaignWindow, type Rule, type RuleData } from "@/domain/rules";

describe("metrics", () => {
  const t = { ...emptyTotals(), impressions: 10_000, clicks: 200, spend: 500, leads_measured: 8, leads_modeled: 2, sales_measured: 1, sales_modeled: 1, revenue_measured: 1000, revenue_modeled: 500 };
  it("computes every ratio", () => {
    expect(deriveMetrics(t)).toMatchObject({ ctr: 0.02, cpc: 2.5, cpm: 50, conversionRate: 0.05, cpl: 50, cac: 250, roas: 3 });
  });
  it("leaves modeled results out of the measured view", () => {
    expect(deriveMetrics(t, "measured")).toMatchObject({ leads: 8, cpl: 62.5, cac: 500, roas: 2 });
  });
  it("reports unknown instead of zero or Infinity", () => {
    expect(deriveMetrics({ ...emptyTotals(), spend: 100 })).toMatchObject({ cpl: null, cac: null, ctr: null, roas: 0 });
    expect(change(5, 0)).toBeNull();
  });
  it("median", () => { expect(median([3, 1, 2])).toBe(2); expect(median([4, 1, 2, 3])).toBe(2.5); expect(median([])).toBeNull(); });
  it("ranges use complete days and do not overlap", () => {
    const r = lastDays(7, "2026-03-10");
    expect(r).toEqual({ from: "2026-03-03", to: "2026-03-09" });
    expect(previousRange(r)).toEqual({ from: "2026-02-24", to: "2026-03-02" });
  });
});

describe("attribution", () => {
  const campaigns: CampaignCandidate[] = [
    { id: "a", platform: "google", utm_campaign: "brand", recentClicks: 100 }, { id: "b", platform: "google", utm_campaign: "generic", recentClicks: 300 },
    { id: "c", platform: "meta", utm_campaign: "audit", recentClicks: 50 }];
  it("is measured only when utm_campaign matches", () => {
    const t = parseTracking("https://x.example/audit?utm_source=facebook&utm_campaign=Audit&fbclid=abc");
    expect(attribute(t, campaigns)).toMatchObject({ campaign_id: "c", attribution: "measured", attribution_confidence: 1 });
  });
  it("a click ID proves the platform, so the campaign is modeled with its click share", () => {
    expect(attribute(parseTracking("https://x.example/?gclid=1"), campaigns)).toMatchObject({ campaign_id: "b", attribution: "modeled", attribution_confidence: 0.75 });
  });
  it("halves confidence for what a lead remembers", () => {
    expect(attribute({ self_reported_source: "I think Google" }, campaigns)).toMatchObject({ attribution: "modeled", attribution_confidence: 0.375 });
  });
  it("never guesses without evidence", () => {
    expect(attribute({}, campaigns)).toMatchObject({ campaign_id: null, attribution: "unattributed" });
    expect(attribute({ utm_campaign: "unknown" }, campaigns).attribution).toBe("unattributed");
    expect(attribute(parseTracking("https://x.example/?ttclid=1"), campaigns).attribution).toBe("unattributed");
    expect(parseTracking("not a url")).toEqual({});
  });
});

describe("pipeline", () => {
  it("weights open deals and rolls overdue ones into this month", () => {
    const rows = forecastByMonth([
      { stage: "negotiation", value: 1000, expected_close_date: "2026-01-02" }, { stage: "won", value: 9999, expected_close_date: "2026-03-02" },
      { stage: "proposal_sent", value: 1000, expected_close_date: "2026-04-02" }], "2026-03-31", 2);
    expect(rows).toEqual([{ month: "2026-03", total: 1000, weighted: 750, deals: 1 }, { month: "2026-04", total: 1000, weighted: 550, deals: 1 }]);
  });
  it("finds the step that loses most deals", () => {
    const reached = [100, 80, 60, 50, 20, 15, 10, 0];
    const { worst } = funnelSteps(STAGES.map((stage, i) => ({ stage, reached: reached[i]!, open_now: 0, open_value: 0, avg_days: null })));
    expect(worst).toEqual({ from: "meeting_scheduled", to: "proposal_sent", conversion: 0.4 });
  });
});

describe("rules", () => {
  const camp = (id: string, current: object, baseline: object): CampaignWindow => ({ id, name: `Campaign ${id}`, platform: "google", status: "active", daily_budget: 100, current: { ...emptyTotals(), ...current }, baseline: { ...emptyTotals(), ...baseline } });
  const data = (o: Partial<RuleData>): RuleData => ({ baselineDays: 7, campaigns: [], org: { current: { leads: 0, won: 0, lost: 0 }, baseline: { leads: 0, won: 0, lost: 0 } }, deals: [], overdueTasks: [], now: Date.parse("2026-03-10"), ...o });
  const rule = (type: Rule["type"], threshold: number, window_days = 7): Rule => ({ id: "r", type, threshold, window_days, severity: "warning" });

  it("reports overspend together with the lead change", () => {
    const [f] = evaluateRule(rule("budget_overspend", 15), data({ campaigns: [camp("x", { spend: 945, leads_measured: 78 }, { spend: 700, leads_measured: 100 })] }));
    expect(f!.message).toBe("Campaign x spent 35% more than its budget over the last 7 days ($945 against $700), while generating 22% fewer leads per day than its previous 7-day average.");
    expect(evaluateRule(rule("budget_overspend", 40), data({ campaigns: [camp("x", { spend: 945 }, {})] }))).toEqual([]);
  });
  it("ignores cost per lead swings on tiny samples", () => {
    const small = camp("s", { spend: 300, leads_measured: 1 }, { spend: 100, leads_measured: 2 }), big = camp("b", { spend: 900, leads_measured: 10 }, { spend: 500, leads_measured: 10 });
    expect(evaluateRule(rule("cpl_increase", 30), data({ campaigns: [small, big] })).map((f) => f.dedupe_key)).toEqual(["cpl_increase:b"]);
  });
  it("covers ROAS, lead volume, win rate, idle deals, benchmark and tasks", () => {
    expect(evaluateRule(rule("roas_below", 2), data({ campaigns: [camp("x", { spend: 1000, revenue_measured: 1500 }, {})] }))).toHaveLength(1);
    expect(evaluateRule(rule("lead_volume_drop", 20), data({ org: { current: { leads: 50, won: 0, lost: 0 }, baseline: { leads: 100, won: 0, lost: 0 } } }))[0]!.metrics.change).toBe(-0.5);
    expect(evaluateRule(rule("conversion_decline", 20), data({ org: { current: { leads: 0, won: 2, lost: 8 }, baseline: { leads: 0, won: 5, lost: 5 } } }))).toHaveLength(1);
    const deal = { id: "d", title: "Deal", stage: "qualified" as const, value: 10, owner: null, last_activity_at: "2026-02-20" };
    expect(evaluateRule(rule("deal_inactive", 14), data({ deals: [deal, { ...deal, id: "won", stage: "won" }] })).map((f) => f.dedupe_key)).toEqual(["deal_inactive:d"]);
    const ctr = (id: string, clicks: number) => camp(id, { impressions: 10_000, clicks }, {});
    expect(evaluateRule(rule("below_benchmark", 30), data({ campaigns: [ctr("a", 200), ctr("b", 210), ctr("c", 90)] })).map((f) => f.dedupe_key)).toEqual(["below_benchmark:c"]);
    expect(evaluateRule(rule("overdue_tasks", 2), data({ overdueTasks: [{ title: "t", client: "A", due_date: "2026-03-01" }] }))).toEqual([]);
  });
});

describe("chunking", () => {
  it("keeps the heading trail and loses no text", () => {
    const chunks = chunkText("# Onboarding\n\nIntro.\n\n## Step 1\n\nSend the contract.\n\n## Step 2\n\n" + "A long sentence here. ".repeat(200));
    expect(chunks[1]).toMatchObject({ heading: "Onboarding › Step 1", content: "Send the contract." });
    expect(Math.max(...chunks.map((c) => c.content.length))).toBeLessThanOrEqual(1200);
    expect(chunks.length).toBeGreaterThan(4);
  });
  it("splits text without any spaces", () => expect(chunkText("x".repeat(5000)).map((c) => c.content.length).every((n) => n <= 1200)).toBe(true));
  it("keeps where each transcript chunk starts", () => {
    const c = chunkTranscript("[00:00] Welcome\n[00:30] More\n[01:10] Next topic\n[1:02:03] Late");
    expect(c.map((x) => x.start_seconds)).toEqual([0, 70, 3723]);
    expect(c[0]!.content).toBe("Welcome\nMore");
  });
});

describe("call coaching", () => {
  const call = "Priya: Hi Sam, this is Priya from Brindlewick. What made you book today?\nSam: Leads are too expensive.\nPriya: That makes sense. How many do you get a month?\nSam: Forty. My budget is tight.\nPriya: Shall we book Thursday for the proposal?";
  const good = () => ({ ...demoAssessment(call, measureCall(call, "Priya Raman")) });
  it("counts instead of judging", () => {
    const m = measureCall(call, "Priya Raman");
    expect(m).toMatchObject({ closer_speaker: "Priya", questions_asked: 3, turns: 5 });
    expect(m.talk_ratio).toBeCloseTo(29 / 38, 1);
    expect(measureCall("just a block of text without speakers", "Priya Raman").talk_ratio).toBeNull();
  });
  it("demo output satisfies the schema Claude has to satisfy", () => {
    const a = validateAssessment(good(), call);
    expect(a.categories.map((c) => c.category)).toEqual(Object.keys(CATEGORIES));
    expect(overallScore(a)).toBeGreaterThan(0);
  });
  it("drops quotes that are not in the transcript", () => {
    const a = good(); a.categories[0]!.evidence = "I will triple your revenue";
    expect(validateAssessment(a, call).categories[0]!.evidence).toBeNull();
  });
  it("rejects missing, duplicate and out-of-range scores", () => {
    const missing = good(); missing.categories = missing.categories.slice(1);
    const twice = good(); twice.categories[0] = { ...twice.categories[1]! };
    const high = good(); high.categories[0] = { category: "introduction" as Category, score: 140, rationale: "", evidence: null };
    for (const bad of [missing, twice, high, {}, null]) expect(() => validateAssessment(bad, call)).toThrow();
  });
});
