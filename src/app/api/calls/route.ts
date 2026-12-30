import { z } from "zod";
import { api } from "@/server/http";
import { analyzeCall } from "@/server/services/coaching";
import { must } from "@/server/supabase";

export const maxDuration = 120;
export const GET = api({ permission: "coaching.use" }, async ({ ctx }) => must(await ctx.db.from("sales_calls").select("id, title, called_at, closer:profiles!sales_calls_closer_id_fkey(id, full_name), call_analyses(id, overall_score, mode, assessment, created_at)").order("called_at", { ascending: false }).order("created_at", { referencedTable: "call_analyses", ascending: false }).limit(200)));

const body = z.object({ title: z.string().trim().min(1, "Give the call a title").max(160), closer_id: z.uuid("Choose who was on the call"), deal_id: z.uuid().nullable(), transcript: z.string().trim().min(100, "The transcript is too short to review (at least 100 characters)").max(200_000, "The transcript is too long (200,000 characters at most)") });
export const POST = api({ permission: "coaching.use", body }, async ({ ctx, body }) => {
  const call = must(await ctx.db.from("sales_calls").insert({ ...body, organization_id: ctx.orgId }).select("id").single());
  // The call is kept even when the analysis fails, and can be analyzed again from its page.
  const analyzed = await analyzeCall(ctx, call.id).then(() => true, (e) => { console.error(e); return false; });
  return { id: call.id, analyzed };
});
