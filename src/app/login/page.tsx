import type { Metadata } from "next";
import { LoginForm } from "@/components/login-form";
import { Logo } from "@/components/logo";
import { DEMO_LOGINS, DEMO_PASSWORD } from "@/lib/demo";

export const metadata: Metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";

export default function LoginPage() {
  const demo = process.env.NEXT_PUBLIC_DEMO_LOGIN === "true" ? { password: DEMO_PASSWORD, users: DEMO_LOGINS.map(({ email, name, role, title }) => ({ email, name, role, title })) } : null;
  return (
    <main className="grid min-h-dvh lg:grid-cols-[5fr_6fr]">
      <section className="hidden flex-col justify-between bg-sidebar p-10 text-sidebar-foreground lg:flex">
        <Logo className="text-lg text-white" />
        <div className="max-w-md">
          <p className="text-3xl leading-tight font-semibold tracking-tight text-balance text-white">Campaigns, deals, calls and procedures, all in one place.</p>
          <dl className="mt-10 divide-y divide-sidebar-border border-y border-sidebar-border text-sm">
            {[["Marketing", "Every lead linked to its campaign, with measured and modeled results kept apart"], ["Sales", "See where deals stop moving and who needs help"], ["Knowledge", "Answers taken from your own procedures, with the source shown"], ["Intelligence", "Rules watch the numbers and alert you when something changes"]].map(([k, v]) => <div key={k} className="grid grid-cols-[6.5rem_1fr] gap-3 py-3"><dt className="font-medium text-white">{k}</dt><dd>{v}</dd></div>)}
          </dl>
        </div>
        <p className="text-xs">Demo workspace of Brindlewick Digital, a fictional agency.</p>
      </section>
      <section className="flex items-center justify-center bg-card p-6"><LoginForm demo={demo} /></section>
    </main>
  );
}
