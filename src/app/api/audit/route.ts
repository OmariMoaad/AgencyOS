import { api } from "@/server/http";
import { must } from "@/server/supabase";

export const GET = api({ permission: "audit.read" }, async ({ ctx }) => must(await ctx.db.from("audit_logs").select("id, action, entity_type, summary, changes, created_at, actor:profiles(full_name)").order("created_at", { ascending: false }).limit(100)));
