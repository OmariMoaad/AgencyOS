import { api } from "@/server/http";
import { analyzeCall } from "@/server/services/coaching";
import { must } from "@/server/supabase";

export const maxDuration = 120;
export const GET = api({ permission: "coaching.use" }, async ({ ctx, params }) => must(await ctx.db.from("sales_calls").select("id, title, transcript, called_at, deal:deals(id, title), closer:profiles!sales_calls_closer_id_fkey(full_name), call_analyses(*)").eq("id", params.id!).order("created_at", { referencedTable: "call_analyses", ascending: false }).single()));
export const POST = api({ permission: "coaching.use" }, ({ ctx, params }) => analyzeCall(ctx, params.id!));
