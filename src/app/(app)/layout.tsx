import { Shell } from "@/components/shell";
import { SignOut } from "@/components/sign-out";
import { aiEnabled } from "@/server/ai";
import { getContext } from "@/server/http";
import { must } from "@/server/supabase";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await getContext();
  // proxy.ts already sent signed-out visitors to /login, so this is an account without access.
  if (!ctx) return <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center"><h1 className="text-lg font-semibold">This account is not active</h1><p className="text-sm text-muted-foreground">Ask your administrator to turn it on again.</p><SignOut /></main>;
  const org = must(await ctx.db.from("organizations").select("name").single());
  return <Shell org={org.name} me={{ id: ctx.userId, name: ctx.name, role: ctx.role, permissions: ctx.permissions, ai: aiEnabled() ? "claude" : "demo" }}>{children}</Shell>;
}
