import { z } from "zod";
import { api } from "@/server/http";
import { generateReport } from "@/server/services/intelligence";
import { must, serviceClient } from "@/server/supabase";

export const maxDuration = 60;
export const GET = api({ permission: "bi.read" }, async ({ ctx }) => must(await ctx.db.from("reports").select("*").order("created_at", { ascending: false }).limit(30)));
export const POST = api({ permission: "bi.manage", body: z.object({ period: z.enum(["daily", "weekly"]) }) }, ({ ctx, body }) => generateReport(serviceClient(), ctx.orgId, body.period));
