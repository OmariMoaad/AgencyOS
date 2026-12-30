import type { Platform } from "@/domain/attribution";
import { addDays, today } from "@/domain/dates";
import { demoAdBatch, demoPerson } from "./demo-data";
import { slackWebhook } from "./slack";
import type { NormalizedBatch, Provider } from "./types";

const ads = (platform: Platform) => ({ pull: async (c: { since: string; until: string }) => demoAdBatch(platform, c.since, c.until) });
const fixed = (make: () => NormalizedBatch) => ({ pull: async () => make() });

const demoLeads = (source: string, count: number, url: (i: number) => string | null): NormalizedBatch => ({
  leads: Array.from({ length: count }, (_, i) => {
    const day = addDays(today(), -(i % 3) - 1), id = `${source}-${day}-${i}`;
    return { external_id: id, ...demoPerson(id), landing_url: url(i), created_at: `${day}T${String(9 + i).padStart(2, "0")}:15:00Z` };
  }),
});

const TASKS: [string, string, string, number, "open" | "in_progress" | "done"][] = [
  ["Approve new creative set", "Cedar Dental", "Ruby Castellan", -6, "open"], ["Fix duplicate lead event", "Falcon Outdoor Co", "Jonas Lind", -4, "in_progress"],
  ["Send monthly report", "Harbor Realty", "Ruby Castellan", -3, "open"], ["Rebuild landing page form", "Juniper Skincare", "Owen Hart", -2, "in_progress"],
  ["Collect release form for case study", "Willow Bakery", "Ruby Castellan", -1, "open"], ["Kickoff notes", "Ember Fitness", "Ruby Castellan", 1, "open"],
  ["Search term review", "Granite Legal", "Elif Kaya", 2, "in_progress"], ["New ad variations", "Coral Travel", "Owen Hart", 4, "open"], ["Access request follow-up", "Summit Software", "Ruby Castellan", -8, "done"],
];

/** To add a provider: write an adapter that returns a NormalizedBatch and list it here. Nothing else changes. */
export const PROVIDERS: Provider[] = [
  { key: "meta_ads", name: "Meta Ads", category: "Advertising", description: "Campaigns, spend and results from Facebook and Instagram.", provides: "Campaigns, daily metrics", requires: "Meta app with Marketing API access, ads_read permission and a system user token", docsUrl: "https://developers.facebook.com/docs/marketing-api/insights", demo: ads("meta") },
  { key: "google_ads", name: "Google Ads", category: "Advertising", description: "Search and Performance Max campaigns.", provides: "Campaigns, daily metrics", requires: "Developer token, OAuth client and refresh token, customer ID", docsUrl: "https://developers.google.com/google-ads/api/docs/start", demo: ads("google") },
  { key: "tiktok_ads", name: "TikTok Ads", category: "Advertising", description: "In-feed and Spark Ads campaigns.", provides: "Campaigns, daily metrics", requires: "TikTok for Business app, OAuth access token, advertiser ID", docsUrl: "https://business-api.tiktok.com/portal/docs", demo: ads("tiktok") },
  { key: "systeme_io", name: "Systeme.io", category: "CRM and email", description: "Email campaigns and funnel sign-ups.", provides: "Email metrics, leads", requires: "Systeme.io public API key", docsUrl: "https://developer.systeme.io",
    demo: { pull: async (c) => ({ ...demoAdBatch("email", c.since, c.until), ...demoLeads("systeme", 3, (i) => `https://brindlewick.example/guide?utm_source=newsletter&utm_medium=email&utm_campaign=${i % 2 ? "growth_letter" : "reactivation"}`) }) } },
  { key: "external_crm", name: "External CRM", category: "CRM and email", description: "Leads from a client-owned or legacy CRM.", provides: "Leads, contacts", requires: "API key or OAuth app of the chosen CRM", docsUrl: "https://developers.hubspot.com/docs/api/overview", demo: fixed(() => demoLeads("crm", 3, () => null)) },
  { key: "clickup", name: "ClickUp", category: "Operations", description: "Client delivery tasks and due dates.", provides: "Tasks", requires: "ClickUp personal token or OAuth app, list IDs", docsUrl: "https://developer.clickup.com",
    demo: fixed(() => ({ tasks: TASKS.map(([title, client, assignee, due, status], i) => ({ external_id: `cu-${i + 1}`, title, client, assignee, status, due_date: addDays(today(), due) })) })) },
  { key: "slack", name: "Slack", category: "Operations", description: "Sends open alerts to a channel.", provides: "Outbound alert digest", requires: "Incoming webhook URL in SLACK_WEBHOOK_URL", docsUrl: "https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks",
    demo: { pull: async ({ alerts }) => ({ delivered: alerts.length, detail: `Simulated. Would post ${alerts.length} open alerts, nothing was sent` }) },
    live: () => (process.env.SLACK_WEBHOOK_URL ? slackWebhook(process.env.SLACK_WEBHOOK_URL) : null) },
  { key: "google_sheets", name: "Google Sheets", category: "Documents", description: "Imports lead lists collected at events.", provides: "Leads", requires: "Google Cloud service account with the Sheets API, sheet shared with it", docsUrl: "https://developers.google.com/workspace/sheets/api/guides/concepts", demo: fixed(() => demoLeads("sheets", 4, () => null)) },
  { key: "google_docs", name: "Google Docs", category: "Documents", description: "Brings procedures into the knowledge base.", provides: "Knowledge documents", requires: "Google Cloud service account with the Docs API, documents shared with it", docsUrl: "https://developers.google.com/workspace/docs/api/how-tos/overview",
    demo: fixed(() => ({ documents: [{ external_id: "gdoc-approvals", title: "Content Approval Workflow", source_url: null, text: "# Content Approval Workflow\n\n## Who approves\n\nThe account manager approves organic posts. Paid ads also need written approval from the client.\n\n## Turnaround\n\nClients have 3 business days to answer. After that the coordinator calls once. If there is still no answer, the content moves to the next slot and is never published without approval." }] })) },
  { key: "call_transcription", name: "Call transcription", category: "Calls", description: "Finished transcripts from a recording provider.", provides: "Call transcripts", requires: "Account with a transcription provider and its API key. Audio is not transcribed in demo mode", docsUrl: "https://developers.deepgram.com/docs",
    demo: fixed(() => ({ calls: [{ external_id: "demo-call-1", title: "Follow-up with Coral Travel", closer_email: "hana@brindlewick.example", called_at: `${addDays(today(), -1)}T14:00:00Z`,
      transcript: "Hana: Hi Theo, this is Hana from Brindlewick, thanks for picking up. I wanted to go over the two questions you sent me. Is now still good?\nTheo: Yes, I have ten minutes.\nHana: You asked how fast we could launch. What is driving the date for you?\nTheo: Our booking season starts in February, so ads have to run by the middle of January.\nHana: That makes sense. What happens if it slips by two weeks?\nTheo: We lose the early bookings, that is about a third of the year.\nHana: Then I would start with search only and add video later. You mentioned you are not sure about the contract length, what worries you there?\nTheo: Three months is fine, twelve is too much.\nHana: Three months is our minimum, so that fits. Can we book the kickoff for Tuesday at eleven?\nTheo: Tuesday works." }] })) },
];
export const getProvider = (key: string) => PROVIDERS.find((p) => p.key === key);
