import { AppError, api } from "@/server/http";
import { must } from "@/server/supabase";

export const DELETE = api({ permission: "org.manage" }, async ({ ctx, params }) => {
  if (must(await ctx.db.from("profiles").select("id").eq("department_id", params.id!).limit(1)).length) throw new AppError(409, "Move its people to another department first");
  must(await ctx.db.from("departments").delete().eq("id", params.id!).select("id"));
});
