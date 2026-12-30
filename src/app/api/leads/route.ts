import { z } from "zod";
import { api } from "@/server/http";
import { must } from "@/server/supabase";

const SIZE = 25;
const query = z.object({ campaign: z.uuid().optional(), attribution: z.enum(["measured", "modeled", "unattributed"]).optional(), q: z.string().trim().max(80).optional(), page: z.coerce.number().int().min(0).max(10_000).default(0) });
export const GET = api({ permission: "leads.read", query }, async ({ ctx, query }) => {
  let find = ctx.db.from("leads").select("id, source, created_at, utm_source, utm_campaign, click_id_type, self_reported_source, attribution, attribution_confidence, attribution_reason, campaign:campaigns(id, name, platform), contact:contacts!inner(full_name, email, company)", { count: "exact" });
  if (query.campaign) find = find.eq("campaign_id", query.campaign);
  if (query.attribution) find = find.eq("attribution", query.attribution);
  if (query.q) find = find.ilike("contacts.full_name", `%${query.q.replace(/[%_\\]/g, "\\$&")}%`);
  const r = await find.order("created_at", { ascending: false }).range(query.page * SIZE, query.page * SIZE + SIZE - 1);
  return { rows: must(r), total: r.count ?? 0, pageSize: SIZE };
});
