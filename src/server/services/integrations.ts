import "server-only";
import { attribute, parseTracking } from "@/domain/attribution";
import { addDays, daysBetween, isoDay, today } from "@/domain/dates";
import { DEMO_HISTORY_DAYS } from "@/integrations/demo-data";
import { getProvider } from "@/integrations/registry";
import type { NormalizedBatch } from "@/integrations/types";
import { AppError } from "../http";
import { must, type Db } from "../supabase";
import { ingest } from "./knowledge";
import { campaignCandidates } from "./marketing";

/** Writes a normalized batch. Knows our tables, knows nothing about providers. Safe to repeat: every write is keyed by external ID. */
export async function persist(db: Db, org: string, source: string, b: NormalizedBatch): Promise<number> {
  let written = 0;
  if (b.accounts?.length) must(await db.from("advertising_accounts").upsert(b.accounts.map((a) => ({ ...a, organization_id: org })), { onConflict: "organization_id,platform,external_id" }).select("id"));
  if (b.campaigns?.length) {
    const accounts = must(await db.from("advertising_accounts").select("id, platform, external_id").eq("organization_id", org));
    const rows = b.campaigns.map(({ account_external_id, ...c }) => ({ ...c, organization_id: org, advertising_account_id: accounts.find((a) => a.platform === c.platform && a.external_id === account_external_id)!.id }));
    // Budgets may be edited in AgencyOS, so an existing campaign is left as it is.
    must(await db.from("campaigns").upsert(rows, { onConflict: "organization_id,platform,external_id", ignoreDuplicates: true }).select("id"));
    written += rows.length;
  }
  if (b.metrics?.length) {
    const campaigns = must(await db.from("campaigns").select("id, platform, external_id").eq("organization_id", org));
    const rows = b.metrics.flatMap(({ campaign_external_id, platform, ...m }) => {
      const c = campaigns.find((x) => x.platform === platform && x.external_id === campaign_external_id);
      return c ? [{ ...m, campaign_id: c.id, organization_id: org, synced_at: new Date().toISOString() }] : [];
    });
    for (let i = 0; i < rows.length; i += 500) must(await db.from("marketing_metrics").upsert(rows.slice(i, i + 500)).select("campaign_id"));
    written += rows.length;
  }
  if (b.leads?.length) {
    const known = new Set(must(await db.from("leads").select("external_id").eq("organization_id", org).eq("source", source).in("external_id", b.leads.map((l) => l.external_id))).map((l) => l.external_id));
    for (const l of b.leads.filter((x) => !known.has(x.external_id))) {
      const contact = must(await db.from("contacts").upsert({ organization_id: org, full_name: l.full_name, email: l.email.toLowerCase(), company: l.company }, { onConflict: "organization_id,email" }).select("id").single());
      const tracking = { ...(l.landing_url ? parseTracking(l.landing_url) : {}), ...l.tracking };
      must(await db.from("leads").insert({ organization_id: org, contact_id: contact.id, source, external_id: l.external_id, landing_url: l.landing_url, created_at: l.created_at, ...tracking, ...attribute(tracking, await campaignCandidates(db, org, isoDay(new Date(l.created_at)))) }).select("id"));
      written++;
    }
  }
  if (b.tasks?.length) written += must(await db.from("tasks").upsert(b.tasks.map((t) => ({ ...t, organization_id: org, source })), { onConflict: "organization_id,source,external_id" }).select("id")).length;
  for (const d of b.documents ?? []) {
    if (must(await db.from("documents").select("id").eq("organization_id", org).eq("external_id", d.external_id)).length) continue;
    await ingest(db, { organization_id: org, title: d.title, kind: "document", category: "general", mime_type: "text/markdown", filename: `${d.external_id}.md`, bytes: new TextEncoder().encode(d.text), source_url: d.source_url, external_id: d.external_id });
    written++;
  }
  for (const { closer_email, ...c } of b.calls ?? []) {
    const closer = must(await db.from("profiles").select("id").eq("organization_id", org).eq("email", closer_email))[0];
    if (closer) written += must(await db.from("sales_calls").upsert({ ...c, organization_id: org, closer_id: closer.id }, { onConflict: "organization_id,external_id", ignoreDuplicates: true }).select("id")).length;
  }
  return written + (b.delivered ?? 0);
}

/** `db` is the service client. The route checks integrations.manage first. */
export async function syncIntegration(db: Db, org: string, key: string, userId: string | null) {
  const provider = getProvider(key);
  if (!provider) throw new AppError(404, "Unknown integration");
  const row = must(await db.from("integrations").select("id, enabled, last_synced_at").eq("organization_id", org).eq("provider", key).single());
  if (!row.enabled) throw new AppError(409, "Turn this integration on before syncing");
  const live = provider.live?.() ?? null, mode = live ? "live" : "demo", started_at = new Date().toISOString();
  // Ad platforms restate recent days, so each sync goes back a little further than the last one.
  const last = row.last_synced_at ? row.last_synced_at.slice(0, 10) : addDays(today(), -DEMO_HISTORY_DAYS);
  const since = addDays(last, row.last_synced_at ? -2 : 0);
  const log = (status: "success" | "failed", records: number, detail: string) => db.from("synchronization_logs").insert({ organization_id: org, integration_id: row.id, mode, status, records, detail, triggered_by: userId, started_at, finished_at: new Date().toISOString() }).select("id").then(must);
  try {
    const alerts = must(await db.from("alerts").select("title, message, severity").eq("organization_id", org).eq("status", "open"));
    const batch = await (live ?? provider.demo).pull({ since: daysBetween(since, today()) > 400 ? addDays(today(), -400) : since, until: today(), alerts });
    const records = await persist(db, org, key, batch);
    must(await db.from("integrations").update({ status: live ? "connected" : "demo", last_synced_at: new Date().toISOString() }).eq("id", row.id).select("id"));
    await log("success", records, batch.detail ?? (live ? "Synchronized" : "Simulated data"));
    return { mode, records, detail: batch.detail ?? null };
  } catch (e) {
    await log("failed", 0, e instanceof Error ? e.message.slice(0, 300) : "Unknown error");
    if (live) await db.from("integrations").update({ status: "disconnected" }).eq("id", row.id);
    throw new AppError(502, `${provider.name} sync failed. See the sync history for details.`);
  }
}
