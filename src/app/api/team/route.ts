import { z } from "zod";
import { ROLES } from "@/domain/permissions";
import { AppError, api } from "@/server/http";
import { must, serviceClient } from "@/server/supabase";

export const GET = api({}, async ({ ctx }) => {
  const [people, departments, roles, permissions, grants] = await Promise.all([
    ctx.db.from("profiles").select("id, full_name, email, job_title, role_key, is_active, department_id, department:departments(name)").order("full_name").then(must),
    ctx.db.from("departments").select("id, name").order("name").then(must), ctx.db.from("roles").select("*").then(must),
    ctx.db.from("permissions").select("*").order("key").then(must), ctx.db.from("role_permissions").select("*").then(must),
  ]);
  return { people, departments, roles: ROLES.map((k) => ({ ...roles.find((r) => r.key === k)!, permissions: grants.filter((g) => g.role_key === k).map((g) => g.permission_key) })), permissions };
});

const body = z.object({ email: z.email("Enter a valid email"), full_name: z.string().trim().min(1, "Enter a name").max(120), job_title: z.string().trim().max(120), role_key: z.enum(ROLES), department_id: z.uuid().nullable() });
/** Creates the account and returns a one-time link the admin passes on. No email service is needed. */
export const POST = api({ permission: "users.manage", body }, async ({ ctx, body, request }) => {
  const system = serviceClient(), email = body.email.toLowerCase();
  if (body.department_id) must(await ctx.db.from("departments").select("id").eq("id", body.department_id).single());
  const { data, error } = await system.auth.admin.generateLink({ type: "invite", email });
  if (error) throw new AppError(error.code === "email_exists" ? 409 : 502, error.code === "email_exists" ? "Someone already uses this email" : "The invitation could not be created");
  const { error: failed } = await system.from("profiles").insert({ ...body, email, id: data.user.id, organization_id: ctx.orgId });
  if (failed) { await system.auth.admin.deleteUser(data.user.id); throw failed; }
  must(await system.from("audit_logs").update({ actor_id: ctx.userId }).eq("entity_type", "profiles").eq("entity_id", data.user.id).select("id"));
  return { link: `${new URL(request.url).origin}/welcome?token=${data.properties.hashed_token}` };
});
