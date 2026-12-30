import type { Platform, Tracking } from "@/domain/attribution";

/** What every provider must translate its own API into. Nothing past this file knows about a provider's format. */
export interface NormalizedBatch {
  accounts?: { external_id: string; platform: Platform; name: string }[];
  campaigns?: { external_id: string; account_external_id: string; platform: Platform; name: string; objective: string; status: "active" | "paused" | "ended"; daily_budget: number; utm_campaign: string; started_on: string; ended_on: string | null }[];
  metrics?: { campaign_external_id: string; platform: Platform; date: string; impressions: number; clicks: number; spend: number; registrations: number; platform_conversions: number }[];
  leads?: { external_id: string; full_name: string; email: string; company: string | null; landing_url: string | null; tracking?: Tracking; created_at: string }[];
  tasks?: { external_id: string; title: string; client: string | null; assignee: string | null; status: "open" | "in_progress" | "done"; due_date: string | null }[];
  documents?: { external_id: string; title: string; text: string; source_url: string | null }[];
  calls?: { external_id: string; title: string; closer_email: string; transcript: string; called_at: string }[];
  /** For outbound providers: how many messages were handed over. */
  delivered?: number;
  detail?: string;
}

export interface SyncContext {
  since: string; until: string;
  /** Open alerts, for outbound providers such as Slack. */
  alerts: { title: string; message: string; severity: string }[];
}

export interface IntegrationAdapter { pull(ctx: SyncContext): Promise<NormalizedBatch> }

export interface Provider {
  key: string; name: string; category: "Advertising" | "Operations" | "Documents" | "CRM and email" | "Calls";
  description: string; provides: string;
  /** What a real connection needs. Shown in the app and explained in docs/integrations.md. */
  requires: string; docsUrl: string;
  demo: IntegrationAdapter;
  /** Present only when a real implementation exists. Returns null while its credentials are missing. */
  live?: () => IntegrationAdapter | null;
}
