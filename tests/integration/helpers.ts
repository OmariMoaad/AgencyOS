import { createClient } from "@supabase/supabase-js";
import { DEMO_PASSWORD, DEMO_USERS } from "@/lib/demo";
import type { Database } from "@/server/database.types";
import { serviceClient, type Db } from "@/server/supabase";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
if (!/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(url)) throw new Error("Integration tests write data, so they only run against a local Supabase");
export const admin = serviceClient();
export const orgId = async () => (await admin.from("organizations").select("id").eq("name", "Brindlewick Digital").single()).data!.id;

/** Signs in for real, so every query below goes through Row Level Security exactly like the browser would. */
export async function signIn(name: string): Promise<{ db: Db; id: string }> {
  const db = createClient<Database>(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } });
  const { data, error } = await db.auth.signInWithPassword({ email: DEMO_USERS.find((u) => u.name.startsWith(name))!.email, password: DEMO_PASSWORD });
  if (error) throw error;
  return { db, id: data.user.id };
}
