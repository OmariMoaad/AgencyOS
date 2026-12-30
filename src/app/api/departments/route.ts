import { z } from "zod";
import { api } from "@/server/http";
import { must } from "@/server/supabase";

export const POST = api({ permission: "org.manage", body: z.object({ name: z.string().trim().min(1, "Enter a name").max(80) }) }, async ({ ctx, body }) => must(await ctx.db.from("departments").insert({ ...body, organization_id: ctx.orgId }).select("id").single()));
