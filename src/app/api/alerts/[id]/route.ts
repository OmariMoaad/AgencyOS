import { z } from "zod";
import { AppError, api } from "@/server/http";
import { explainAlert } from "@/server/services/intelligence";
import { must } from "@/server/supabase";

export const maxDuration = 60;
export const PATCH = api({ permission: "bi.manage", body: z.object({ status: z.enum(["acknowledged", "resolved"]) }) }, async ({ ctx, params, body }) => {
  const rows = must(await ctx.db.from("alerts").update({ ...body, handled_by: ctx.userId, resolved_at: body.status === "resolved" ? new Date().toISOString() : null }).eq("id", params.id!).neq("status", "resolved").select("id"));
  if (!rows.length) throw new AppError(404, "This alert is already closed");
});
export const POST = api({ permission: "bi.manage" }, ({ ctx, params }) => explainAlert(ctx, params.id!));
