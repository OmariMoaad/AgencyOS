import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import type { Database } from "./database.types";

export type Db = SupabaseClient<Database>;
export const env = (name: string) => {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}. See .env.example`);
  return value;
};

/** Acts as the signed-in user. Every query goes through Row Level Security. */
export async function userClient(): Promise<Db> {
  const jar = await cookies();
  return createServerClient<Database>(env("NEXT_PUBLIC_SUPABASE_URL"), env("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"), {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (all) => { try { all.forEach(({ name, value, options }) => jar.set(name, value, options)); } catch { /* Server Components cannot set cookies; proxy.ts refreshes them */ } },
    },
  });
}

/** Bypasses RLS. Only for system writes, after the caller's permission has been checked. */
export const serviceClient = (): Db =>
  createClient<Database>(env("NEXT_PUBLIC_SUPABASE_URL"), env("SUPABASE_SECRET_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });

/** Unwraps a Supabase result or throws, so no query error is silently ignored. */
export function must<T>(r: { data: T; error: { message: string; code?: string } | null }): NonNullable<T> {
  if (r.error) throw Object.assign(new Error(r.error.message), { code: r.error.code });
  return r.data as NonNullable<T>;
}
