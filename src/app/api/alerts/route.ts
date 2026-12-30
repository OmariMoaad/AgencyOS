import { api } from "@/server/http";
import { runRules } from "@/server/services/intelligence";
import { must, serviceClient } from "@/server/supabase";

export const GET = api({ permission: "bi.read" }, async ({ ctx }) => must(await ctx.db.from("alerts").select("id, title, message, severity, status, metrics, suggested_actions, explanation, explanation_mode, link, created_at, last_seen_at, resolved_at, rule:business_rules(name), handler:profiles(full_name)").order("created_at", { ascending: false }).limit(200)));
export const POST = api({ permission: "bi.manage" }, ({ ctx }) => runRules(serviceClient(), ctx.orgId));
