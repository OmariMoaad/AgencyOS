import { z } from "zod";
import { ROLES } from "@/domain/permissions";
import { AppError, api } from "@/server/http";
import { deleteDocument } from "@/server/services/knowledge";
import { must } from "@/server/supabase";

export const PATCH = api({ permission: "knowledge.manage", body: z.object({ allowed_roles: z.array(z.enum(ROLES)).min(1).nullable() }) }, async ({ ctx, params, body }) => {
  if (!must(await ctx.db.from("documents").update(body).eq("id", params.id!).select("id")).length) throw new AppError(404, "Document not found");
});
export const DELETE = api({ permission: "knowledge.manage" }, ({ ctx, params }) => deleteDocument(ctx, params.id!));
