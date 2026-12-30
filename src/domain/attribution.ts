/**
 * Links a lead to a campaign and says how sure we are.
 *
 * measured     - the landing URL carried a utm_campaign that matches one of our campaigns.
 * modeled      - we know the platform (click ID, utm_source, or what the lead told us) but not the
 *                campaign. A click ID alone does not name the campaign without a lookup in the ad
 *                platform, so we pick the campaign with the most recent clicks there and record
 *                its click share as the confidence.
 * unattributed - no usable evidence. We leave it empty instead of guessing.
 */
export type Platform = "meta" | "google" | "tiktok" | "email";
export const PLATFORM_NAME: Record<Platform, string> = { meta: "Meta Ads", google: "Google Ads", tiktok: "TikTok Ads", email: "Email" };
export type AttributionStatus = "measured" | "modeled" | "unattributed";

export interface Tracking {
  utm_source?: string | null; utm_medium?: string | null; utm_campaign?: string | null; utm_content?: string | null;
  click_id?: string | null; click_id_type?: "gclid" | "fbclid" | "ttclid" | null; self_reported_source?: string | null;
}
export interface CampaignCandidate { id: string; platform: Platform; utm_campaign: string; recentClicks: number }
export interface Attribution { campaign_id: string | null; attribution: AttributionStatus; attribution_confidence: number; attribution_reason: string }

export function parseTracking(landingUrl: string): Tracking {
  const url = URL.parse(landingUrl);
  if (!url) return {};
  const q = (k: string) => url.searchParams.get(k)?.trim().slice(0, 200) || null;
  const click_id_type = (["gclid", "fbclid", "ttclid"] as const).find((k) => q(k)) ?? null;
  return {
    utm_source: q("utm_source")?.toLowerCase() ?? null, utm_medium: q("utm_medium")?.toLowerCase() ?? null,
    utm_campaign: q("utm_campaign")?.toLowerCase() ?? null, utm_content: q("utm_content"),
    click_id_type, click_id: click_id_type && q(click_id_type),
  };
}

const CLICK_PLATFORM = { gclid: "google", fbclid: "meta", ttclid: "tiktok" } as const;
const SOURCE_PLATFORM: [RegExp, Platform][] = [
  [/facebook|instagram|\bmeta\b|\bfb\b|\big\b/i, "meta"], [/google|youtube|adwords/i, "google"],
  [/tik\s?tok/i, "tiktok"], [/e-?mail|newsletter/i, "email"],
];
const platformOf = (text?: string | null) => SOURCE_PLATFORM.find(([re]) => text && re.test(text))?.[1];

export function attribute(t: Tracking, campaigns: CampaignCandidate[]): Attribution {
  const exact = t.utm_campaign && campaigns.find((c) => c.utm_campaign === t.utm_campaign);
  if (exact) return { campaign_id: exact.id, attribution: "measured", attribution_confidence: 1, attribution_reason: `UTM campaign "${t.utm_campaign}" matched` };

  // Strongest evidence first. What a person remembers is weaker than what the browser sent.
  const evidence: [Platform | undefined, string, number][] = [
    [t.click_id_type ? CLICK_PLATFORM[t.click_id_type] : undefined, `${t.click_id_type} proves the platform, not the campaign`, 1],
    [platformOf(t.utm_source), `utm_source "${t.utm_source}" names the platform only`, 1],
    [platformOf(t.self_reported_source), `Lead said "${t.self_reported_source}"`, 0.5],
  ];
  for (const [platform, why, weight] of evidence) {
    const pool = campaigns.filter((c) => c.platform === platform);
    const clicks = pool.reduce((s, c) => s + c.recentClicks, 0);
    if (!platform || clicks === 0) continue;
    const best = pool.reduce((a, b) => (b.recentClicks > a.recentClicks ? b : a));
    return {
      campaign_id: best.id, attribution: "modeled", attribution_confidence: Math.round((best.recentClicks / clicks) * weight * 1000) / 1000,
      attribution_reason: `${why}. Assigned to the ${PLATFORM_NAME[platform]} campaign with the most clicks in the last 7 days`,
    };
  }
  return { campaign_id: null, attribution: "unattributed", attribution_confidence: 0, attribution_reason: "No tracking data that identifies a platform or campaign" };
}
