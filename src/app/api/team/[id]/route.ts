import { z } from "zod";
import { ROLES } from "@/domain/permissions";
import { AppError, api } from "@/server/http";
import { must } from "@/server/supabase";

const body = z.object({ role_key: z.enum(ROLES), department_id: z.uuid().nullable(), is_active: z.boolean() }).partial().refine((b) => Object.keys(b).length > 0, "Nothing to change");
export const PATCH = api({ permission: "users.manage", body }, async ({ ctx, params, body }) => {
  if (params.id === ctx.userId && body.is_active === false) throw new AppError(409, "You cannot deactivate yourself");
  if (body.department_id) must(await ctx.db.from("departments").select("id").eq("id", body.department_id).single());
  if (!must(await ctx.db.from("profiles").update(body).eq("id", params.id!).select("id")).length) throw new AppError(404, "Person not found");
});
