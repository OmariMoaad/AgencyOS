import { z } from "zod";
import { AppError, api } from "@/server/http";
import { must } from "@/server/supabase";

/** Planned budget in AgencyOS. It drives the budget alert and does not change the ad platform. */
export const PATCH = api({ permission: "marketing.write", body: z.object({ daily_budget: z.number().min(0).max(100_000) }) }, async ({ ctx, params, body }) => {
  const rows = must(await ctx.db.from("campaigns").update(body).eq("id", params.id!).select("id"));
  if (!rows.length) throw new AppError(404, "Campaign not found");
});
