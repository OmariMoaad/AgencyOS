import { z } from "zod";
import { api } from "@/server/http";
import { must } from "@/server/supabase";

export const GET = api({}, async ({ ctx }) => must(await ctx.db.from("notifications").select("id, title, body, link, read_at, created_at").order("created_at", { ascending: false }).limit(20)));
export const PATCH = api({ body: z.object({ id: z.uuid().optional() }) }, async ({ ctx, body }) => {
  const q = ctx.db.from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
  must(await (body.id ? q.eq("id", body.id) : q.eq("user_id", ctx.userId)).select("id"));
});
