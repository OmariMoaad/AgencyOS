/**
 * Simulated provider data for the fictional agency. Deterministic: the same campaign and day
 * always give the same numbers, except that the last few days carry the problems the alert
 * rules are meant to catch, so the demo stays interesting whenever it is opened.
 */
import type { Platform } from "@/domain/attribution";
import { addDays, daysBetween, today } from "@/domain/dates";
import type { NormalizedBatch } from "./types";

export function random(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
}

type Problem = "overspend" | "cpl" | "weak_ctr";
export interface DemoCampaign { id: string; platform: Platform; name: string; objective: string; budget: number; cpm: number; ctr: number; cvr: number; utm: string; quality: number; problem?: Problem; endedDaysAgo?: number }

export const DEMO_CAMPAIGNS: DemoCampaign[] = [
  { id: "m-101", platform: "meta", name: "Free Growth Audit", objective: "Leads", budget: 160, cpm: 15, ctr: 0.0135, cvr: 0.0202, utm: "growth_audit", quality: 1 },
  { id: "m-102", platform: "meta", name: "Retail Case Study Carousel", objective: "Leads", budget: 110, cpm: 14, ctr: 0.012, cvr: 0.0174, utm: "retail_case_study", quality: 1.1 },
  { id: "m-103", platform: "meta", name: "Webinar: Scale Without Burnout", objective: "Registrations", budget: 90, cpm: 12, ctr: 0.0145, cvr: 0.0224, utm: "scale_webinar", quality: 0.7, problem: "cpl" },
  { id: "m-104", platform: "meta", name: "Site Visitor Retargeting", objective: "Leads", budget: 60, cpm: 19, ctr: 0.019, cvr: 0.0308, utm: "site_retargeting", quality: 1.4 },
  { id: "g-201", platform: "google", name: "Brand Search", objective: "Leads", budget: 45, cpm: 95, ctr: 0.081, cvr: 0.0504, utm: "brand_search", quality: 1.6 },
  { id: "g-202", platform: "google", name: "Performance Agency Search", objective: "Leads", budget: 190, cpm: 210, ctr: 0.046, cvr: 0.042, utm: "performance_search", quality: 1.3, problem: "overspend" },
  { id: "g-203", platform: "google", name: "Local SEO Services", objective: "Leads", budget: 95, cpm: 160, ctr: 0.043, cvr: 0.0347, utm: "local_seo", quality: 1 },
  { id: "g-204", platform: "google", name: "Performance Max Leads", objective: "Leads", budget: 120, cpm: 88, ctr: 0.036, cvr: 0.0185, utm: "pmax_leads", quality: 0.35 },
  { id: "t-301", platform: "tiktok", name: "Founder Stories", objective: "Leads", budget: 85, cpm: 8, ctr: 0.0098, cvr: 0.0095, utm: "founder_stories", quality: 0.8 },
  { id: "t-302", platform: "tiktok", name: "Creative Teardown Series", objective: "Traffic", budget: 75, cpm: 7.5, ctr: 0.0092, cvr: 0.009, utm: "creative_teardown", quality: 0.7, problem: "weak_ctr" },
  { id: "t-303", platform: "tiktok", name: "UGC Offer Test", objective: "Leads", budget: 50, cpm: 8.5, ctr: 0.0105, cvr: 0.0101, utm: "ugc_offer", quality: 1.2 },
  { id: "e-401", platform: "email", name: "Monthly Growth Letter", objective: "Leads", budget: 12, cpm: 9, ctr: 0.026, cvr: 0.0168, utm: "growth_letter", quality: 1.5 },
  { id: "e-402", platform: "email", name: "Lead Reactivation Sequence", objective: "Leads", budget: 8, cpm: 8, ctr: 0.031, cvr: 0.0179, utm: "reactivation", quality: 1.2 },
  { id: "m-105", platform: "meta", name: "Autumn Landing Page Test", objective: "Leads", budget: 70, cpm: 15, ctr: 0.011, cvr: 0.0134, utm: "landing_test", quality: 0.8, endedDaysAgo: 40 },
];
const ACCOUNT: Record<Platform, string> = { meta: "Brindlewick Meta Ads", google: "Brindlewick Google Ads", tiktok: "Brindlewick TikTok Ads", email: "Brindlewick Email" };
export const DEMO_HISTORY_DAYS = 120;

/** Extra conversion-rate factor per day, shared with the seed so CRM leads match ad clicks. */
export function demoDay(c: DemoCampaign, date: string, now = today()) {
  const r = random(`${c.id}:${date}`), ago = daysBetween(date, now), weekday = new Date(date).getUTCDay();
  const weekend = weekday === 0 || weekday === 6 ? (c.platform === "google" ? 0.72 : 0.93) : 1.04;
  const season = 1 + 0.08 * Math.sin(Date.parse(date) / 86_400_000 / 9);
  let spend = c.budget * weekend * season * (0.88 + r() * 0.2), ctr = c.ctr * (0.88 + r() * 0.24), cvr = c.cvr * (0.85 + r() * 0.3), cpm = c.cpm * (0.92 + r() * 0.16);
  if (c.problem === "overspend" && ago <= 3) { spend = c.budget * (1.3 + r() * 0.1); cpm *= 1.35; cvr *= 0.72; }
  if (c.problem === "cpl" && ago <= 7) { ctr *= 0.72; cvr *= 0.68; cpm *= 1.12; }
  if (c.problem === "weak_ctr" && ago <= 21) ctr *= 0.5;
  const impressions = Math.round((spend / cpm) * 1000), clicks = Math.round(impressions * ctr);
  return { impressions, clicks, spend: Math.round(spend * 100) / 100, cvr, expectedLeads: clicks * cvr };
}

export function demoAdBatch(platform: Platform, since: string, until: string): NormalizedBatch {
  const now = today(), mine = DEMO_CAMPAIGNS.filter((c) => c.platform === platform);
  return {
    accounts: [{ external_id: `demo-${platform}`, platform, name: ACCOUNT[platform] }],
    campaigns: mine.map((c) => ({
      external_id: c.id, account_external_id: `demo-${platform}`, platform, name: c.name, objective: c.objective, daily_budget: c.budget, utm_campaign: c.utm,
      status: c.endedDaysAgo ? "ended" as const : "active" as const, started_on: addDays(now, -DEMO_HISTORY_DAYS), ended_on: c.endedDaysAgo ? addDays(now, -c.endedDaysAgo) : null,
    })),
    metrics: mine.flatMap((c) => Array.from({ length: Math.max(0, daysBetween(since, until) + 1) }, (_, i) => addDays(since, i))
      .filter((date) => date < now && (!c.endedDaysAgo || date <= addDays(now, -c.endedDaysAgo)))
      .map((date) => {
        const d = demoDay(c, date);
        return { campaign_external_id: c.id, platform, date, impressions: d.impressions, clicks: d.clicks, spend: d.spend, registrations: Math.round(d.expectedLeads * (c.objective === "Registrations" ? 1.8 : 0.4)), platform_conversions: Math.round(d.expectedLeads * 1.3) };
      })),
    detail: "Simulated campaign data",
  };
}

const FIRST = ["Amara", "Bruno", "Clara", "Dario", "Esme", "Felix", "Greta", "Hugo", "Iris", "Jonah", "Katya", "Lars", "Maya", "Nico", "Opal", "Pavel", "Rosa", "Samir", "Thea", "Umar", "Vera", "Wren", "Yusuf", "Zora"];
const LAST = ["Abbott", "Bianchi", "Castell", "Dahl", "Ekberg", "Farrow", "Grimaldi", "Holt", "Ito", "Jansen", "Kerr", "Lopes", "Moreau", "Nowak", "Osei", "Petrov", "Quinn", "Rossi", "Silva", "Tran", "Ueda", "Vance", "Wolfe", "Zeller"];
const BIZ = ["Cedar", "Harbor", "Juniper", "Copper", "Willow", "Granite", "Meadow", "Falcon", "Orchard", "Lantern", "Summit", "Birch", "Coral", "Ember", "Saffron", "Thistle", "Maple", "Riverside", "Pebble", "Marigold", "Northgate", "Hazel", "Tidal", "Amber", "Fern", "Beacon", "Clover", "Slate", "Poppy", "Ridge", "Linden", "Wild Oak"];
const KIND = ["Dental", "Interiors", "Outdoor Co", "Legal", "Fitness", "Bakery", "Realty", "Skincare", "Logistics", "Academy", "Furniture", "Clinics", "Coffee", "Travel", "Software", "Homes", "Optics", "Catering", "Studios", "Veterinary", "Events", "Ceramics", "Cycles", "Consulting"];
export function demoPerson(seed: string) {
  const r = random(seed), pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)]!;
  const first = pick(FIRST), last = pick(LAST), company = `${pick(BIZ)} ${pick(KIND)}`;
  return { full_name: `${first} ${last}`, email: `${first}.${last}.${seed.replace(/\W/g, "")}@${company.toLowerCase().replace(/\W/g, "")}.example`.toLowerCase(), company };
}
