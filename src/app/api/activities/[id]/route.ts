import { z } from "zod";
import { AppError, api } from "@/server/http";
import { must } from "@/server/supabase";

export const PATCH = api({ permission: "sales.write", body: z.object({ done: z.boolean() }) }, async ({ ctx, params, body }) => {
  const rows = must(await ctx.db.from("deal_activities").update({ completed_at: body.done ? new Date().toISOString() : null }).eq("id", params.id!).eq("type", "follow_up").select("id"));
  if (!rows.length) throw new AppError(404, "Reminder not found");
});
