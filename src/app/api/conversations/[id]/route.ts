import { api } from "@/server/http";
import { must } from "@/server/supabase";

export const GET = api({}, async ({ ctx, params }) => must(await ctx.db.from("messages").select("id, role, content, metadata, created_at").eq("conversation_id", params.id!).order("created_at")));
export const DELETE = api({}, async ({ ctx, params }) => { must(await ctx.db.from("conversations").delete().eq("id", params.id!).select("id")); });
