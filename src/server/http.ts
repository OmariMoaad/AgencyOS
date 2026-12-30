import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import type { Permission, RoleKey } from "@/domain/permissions";
import { userClient, type Db } from "./supabase";

export class AppError extends Error { constructor(public status: number, message: string) { super(message); } }

export interface Context { db: Db; userId: string; orgId: string; name: string; role: RoleKey; permissions: Permission[] }

export async function getContext(): Promise<Context | null> {
  const db = await userClient();
  const { data } = await db.auth.getUser();
  if (!data.user) return null;
  const { data: p } = await db.from("profiles").select("organization_id, full_name, role_key, is_active").eq("id", data.user.id).maybeSingle();
  if (!p?.is_active) return null;
  const { data: perms } = await db.from("role_permissions").select("permission_key").eq("role_key", p.role_key);
  return { db, userId: data.user.id, orgId: p.organization_id, name: p.full_name, role: p.role_key as RoleKey, permissions: (perms ?? []).map((x) => x.permission_key as Permission) };
}

export const requirePermission = (ctx: Context, p: Permission) => { if (!ctx.permissions.includes(p)) throw new AppError(403, "Your role does not allow this"); };

export function errorResponse(e: unknown) {
  if (e instanceof z.ZodError) return NextResponse.json({ error: e.issues.map((i) => `${i.path.join(".") || "input"}: ${i.message}`).join(". ") }, { status: 400 });
  if (e instanceof AppError) return NextResponse.json({ error: e.message }, { status: e.status });
  const code = (e as { code?: string })?.code;
  if (code === "42501") return NextResponse.json({ error: "Your role does not allow this" }, { status: 403 });
  if (code === "PGRST116") return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (code === "23505") return NextResponse.json({ error: "This already exists" }, { status: 409 });
  if (code === "P0001") return NextResponse.json({ error: (e as Error).message }, { status: 409 });
  if (code?.startsWith("23") || code?.startsWith("22")) return NextResponse.json({ error: "The data was rejected by a database rule" }, { status: 400 });
  console.error(JSON.stringify({ level: "error", at: new Date().toISOString(), message: e instanceof Error ? e.message : String(e), code, stack: e instanceof Error ? e.stack : undefined }));
  return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
}

type Args<B, Q> = { ctx: Context; body: B; query: Q; params: Record<string, string>; request: Request };

/** The result type travels with the handler, so the browser reads it with `useApi<typeof GET>()`. */
export type Handler<R> = ((request: Request, route: { params: Promise<Record<string, string>> }) => Promise<Response>) & { __result?: R };

/** One wrapper for every API route: sign-in, permission, input validation, error format. */
export function api<R, B = undefined, Q = undefined>(
  opts: { permission?: Permission; body?: z.ZodType<B>; query?: z.ZodType<Q> },
  run: (a: Args<B, Q>) => Promise<R>,
): Handler<R> {
  return async (request, route) => {
    try {
      const ctx = await getContext();
      if (!ctx) throw new AppError(401, "Please sign in");
      if (opts.permission) requirePermission(ctx, opts.permission);
      const params = (await route.params) ?? {}; // undefined on routes without a dynamic segment
      if (params.id) z.uuid().parse(params.id);
      const query = opts.query ? opts.query.parse(Object.fromEntries(new URL(request.url).searchParams)) : (undefined as Q);
      const body = opts.body ? opts.body.parse(await request.json().catch(() => null)) : (undefined as B);
      return NextResponse.json((await run({ ctx, body, query, params, request })) ?? { ok: true });
    } catch (e) { return errorResponse(e); }
  };
}

export const day = z.iso.date();
export const rangeQuery = z.object({ from: day, to: day }).refine((r) => r.from <= r.to, "Start must be before end")
  .refine((r) => Date.parse(r.to) - Date.parse(r.from) <= 366 * 86_400_000, "Choose a range of one year or less");
