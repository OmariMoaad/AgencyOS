import { z } from "zod";
import { AppError, api } from "@/server/http";
import { must } from "@/server/supabase";

const body = z.object({ threshold: z.number().positive("The threshold must be above zero").max(100_000), window_days: z.number().int().min(1).max(90), severity: z.enum(["info", "warning", "critical"]), enabled: z.boolean() }).partial().refine((b) => Object.keys(b).length > 0, "Nothing to change");
export const PATCH = api({ permission: "bi.manage", body }, async ({ ctx, params, body }) => {
  if (!must(await ctx.db.from("business_rules").update(body).eq("id", params.id!).select("id")).length) throw new AppError(404, "Rule not found");
});
