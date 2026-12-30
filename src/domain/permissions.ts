/** Mirrors the permissions table. Postgres RLS is what enforces these; the UI only uses them to hide what would be refused. */
export type Permission =
  | "org.manage" | "users.manage" | "audit.read" | "marketing.read" | "marketing.write" | "sales.read" | "sales.read_all" | "sales.write"
  | "leads.read" | "knowledge.read" | "knowledge.manage" | "coaching.use" | "coaching.read_all" | "bi.read" | "bi.manage" | "integrations.read" | "integrations.manage";
export const ROLES = ["admin", "manager", "sales", "marketing", "employee"] as const;
export type RoleKey = (typeof ROLES)[number];
