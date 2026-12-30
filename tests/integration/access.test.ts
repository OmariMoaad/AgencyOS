import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { retrieve } from "@/server/services/knowledge";
import type { Database } from "@/server/database.types";
import type { Db } from "@/server/supabase";
import { admin, orgId, signIn } from "./helpers";

type Table = keyof Database["public"]["Tables"];
const who = {} as Record<"Nadia" | "Tomas" | "Priya" | "Elif" | "Ruby", { db: Db; id: string }>;
let org = "", otherOrg = "";
const count = async (db: Db, table: Table) => (await db.from(table).select("*", { count: "exact", head: true })).count ?? 0;

beforeAll(async () => {
  for (const n of ["Nadia", "Tomas", "Priya", "Elif", "Ruby"] as const) who[n] = await signIn(n);
  org = await orgId();
  otherOrg = (await admin.from("organizations").insert({ name: "RLS test agency" }).select("id").single()).data!.id;
  const account = (await admin.from("advertising_accounts").insert({ organization_id: otherOrg, platform: "meta", external_id: "rls", name: "Other" }).select("id").single()).data!.id;
  await admin.from("campaigns").insert({ organization_id: otherOrg, advertising_account_id: account, objective: "leads", name: "Other agency campaign", platform: "meta", external_id: "rls", utm_campaign: "rls", daily_budget: 1, started_on: "2026-01-01" }).throwOnError();
});
afterAll(async () => { if (otherOrg) await admin.from("organizations").delete().eq("id", otherOrg).throwOnError(); });

describe("what each role can read", () => {
  // true: rows come back. false: the database returns nothing.
  const table: [Table, Record<keyof typeof who, boolean>][] = [
    ["marketing_metrics", { Nadia: true, Tomas: true, Priya: false, Elif: true, Ruby: false }],
    ["deals", { Nadia: true, Tomas: true, Priya: true, Elif: false, Ruby: false }],
    ["alerts", { Nadia: true, Tomas: true, Priya: false, Elif: false, Ruby: false }],
    ["audit_logs", { Nadia: true, Tomas: true, Priya: false, Elif: false, Ruby: false }],
    ["call_analyses", { Nadia: true, Tomas: true, Priya: true, Elif: false, Ruby: false }],
    ["documents", { Nadia: true, Tomas: true, Priya: true, Elif: true, Ruby: true }],
  ];
  it.each(table)("%s", async (name, expected) => {
    for (const [n, allowed] of Object.entries(expected)) expect([n, (await count(who[n as keyof typeof who].db, name)) > 0]).toEqual([n, allowed]);
  });
  it("gives a visitor without a session nothing", async () => {
    const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } });
    for (const t of ["deals", "documents", "profiles", "organizations"]) expect((await anon.from(t).select("*").limit(1)).data ?? []).toEqual([]);
  });
  it("never shows another agency", async () => {
    expect((await who.Nadia.db.from("campaigns").select("id").eq("organization_id", otherOrg)).data).toEqual([]);
    expect((await who.Nadia.db.from("organizations").select("id")).data).toHaveLength(1);
  });
  it("shows a closer only their own and unassigned deals", async () => {
    const { data } = await who.Priya.db.from("deals").select("owner_id");
    expect(data!.length).toBeGreaterThan(0);
    expect(data!.every((d) => d.owner_id === null || d.owner_id === who.Priya.id)).toBe(true);
  });
  it("shows a closer only their own calls", async () => {
    const { data } = await who.Priya.db.from("sales_calls").select("closer_id");
    expect(data!.length).toBeGreaterThan(0);
    expect(data!.every((c) => c.closer_id === who.Priya.id)).toBe(true);
  });
});

describe("restricted documents", () => {
  const question = "What commission does a closer earn on a new retainer?";
  const titles = async (db: Db) => (await retrieve(db, question, 12)).map((c) => c.title);
  it("reach the assistant only for the roles that may read them", async () => {
    expect(await titles(who.Tomas.db)).toContain("Compensation and Commission Plan");
    for (const n of ["Priya", "Elif", "Ruby"] as const) expect(await titles(who[n].db)).not.toContain("Compensation and Commission Plan");
  });
  it("cannot be downloaded from storage", async () => {
    const { data } = await admin.from("documents").select("storage_path").eq("title", "Compensation and Commission Plan").single();
    expect((await who.Ruby.db.storage.from("documents").download(data!.storage_path!)).error).not.toBeNull();
    expect((await who.Tomas.db.storage.from("documents").download(data!.storage_path!)).error).toBeNull();
  });
});

describe("writes the interface never offers", () => {
  const untouched = async (r: PromiseLike<{ data: unknown[] | null; error: unknown }>) => { const { data, error } = await r; expect(error !== null || data!.length === 0).toBe(true); };
  it("an employee cannot become an admin", () => untouched(who.Ruby.db.from("profiles").update({ role_key: "admin" }).eq("id", who.Ruby.id).select("id")));
  it("a manager cannot make themselves an admin", () => untouched(who.Tomas.db.from("profiles").update({ role_key: "admin" }).eq("id", who.Tomas.id).select("id")));
  it("a role cannot be given new permissions", () => untouched(who.Nadia.db.from("role_permissions").insert({ role_key: "employee", permission_key: "sales.read" }).select("role_key")));
  it("a closer cannot change a colleague's deal", async () => {
    const { data } = await admin.from("deals").select("id").eq("organization_id", org).neq("owner_id", who.Priya.id).limit(1).single();
    await untouched(who.Priya.db.from("deals").update({ value: 1 }).eq("id", data!.id).select("id"));
  });
  it("a media buyer cannot change alert rules", async () => { const { data } = await admin.from("business_rules").select("id").eq("organization_id", org).limit(1).single(); await untouched(who.Elif.db.from("business_rules").update({ threshold: 999 }).eq("id", data!.id).select("id")); });
  it("nobody can write or erase the activity history", async () => {
    await untouched(who.Nadia.db.from("audit_logs").delete().neq("id", "00000000-0000-0000-0000-000000000000" as never).select("id"));
    expect(await count(who.Nadia.db, "audit_logs")).toBeGreaterThan(0);
  });
  it("the last admin cannot be demoted", async () => {
    const { error } = await who.Nadia.db.from("profiles").update({ role_key: "employee" }).eq("id", who.Nadia.id).select("id");
    expect(error).not.toBeNull();
    expect((await admin.from("profiles").select("role_key").eq("id", who.Nadia.id).single()).data!.role_key).toBe("admin");
  });
  it("an integration cannot be marked connected by hand", async () => {
    await untouched(who.Nadia.db.from("integrations").update({ status: "connected" }).eq("organization_id", org).select("id"));
    expect((await admin.from("integrations").select("id").eq("status", "connected")).data).toEqual([]);
  });
  it("sales totals are closed to roles without access", async () => {
    expect((await who.Ruby.db.rpc("revenue_by_day", { p_from: "2026-12-01", p_to: "2026-12-05" })).error).not.toBeNull();
    expect((await who.Ruby.db.rpc("marketing_performance", { p_from: "2026-12-01", p_to: "2026-12-05", p_group: "day" })).error).not.toBeNull();
  });
});
