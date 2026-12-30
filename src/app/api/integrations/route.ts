import { PROVIDERS } from "@/integrations/registry";
import { api } from "@/server/http";
import { must } from "@/server/supabase";

export const GET = api({ permission: "integrations.read" }, async ({ ctx }) => {
  const [rows, logs] = await Promise.all([
    ctx.db.from("integrations").select("id, provider, enabled, status, last_synced_at").then(must),
    ctx.db.from("synchronization_logs").select("id, integration_id, mode, status, records, detail, started_at, by:profiles(full_name)").order("started_at", { ascending: false }).limit(100).then(must),
  ]);
  return PROVIDERS.flatMap(({ live, key, name, category, description, provides, requires, docsUrl }) => {
    const row = rows.find((r) => r.provider === key);
    return row ? [{ key, name, category, description, provides, requires, docsUrl, hasLiveAdapter: Boolean(live), credentialsFound: Boolean(live?.()), status: row.status as "demo" | "connected" | "disconnected", enabled: row.enabled, last_synced_at: row.last_synced_at, logs: logs.filter((l) => l.integration_id === row.id) }] : [];
  });
});
