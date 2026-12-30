import { z } from "zod";
import { api } from "@/server/http";
import { must } from "@/server/supabase";

export const GET = api({}, async ({ ctx }) => must(await ctx.db.from("organizations").select("name, timezone, monthly_revenue_target, target_roas, target_cpl").single()));
const body = z.object({ name: z.string().trim().min(1).max(120), monthly_revenue_target: z.number().min(0).max(1e9), target_roas: z.number().positive().max(1000), target_cpl: z.number().positive().max(100_000) });
export const PATCH = api({ permission: "org.manage", body }, async ({ ctx, body }) => { must(await ctx.db.from("organizations").update(body).eq("id", ctx.orgId).select("id").single()); });
