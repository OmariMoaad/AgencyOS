"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { ChevronRight, LoaderCircle } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Field, Initials } from "@/components/kit";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabaseBrowser } from "@/lib/supabase-browser";

const schema = z.object({ email: z.email("Enter a valid email"), password: z.string().min(1, "Enter your password") });
type Values = z.infer<typeof schema>;

export function LoginForm({ demo }: { demo: { password: string; users: { email: string; name: string; role: string; title: string }[] } | null }) {
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(schema) });
  const [error, setError] = useState<string | null>(null), [busy, setBusy] = useState<string | null>(null);
  async function signIn(v: Values) {
    setError(null);
    const { error } = await supabaseBrowser().auth.signInWithPassword(v);
    if (error) { setBusy(null); return setError(error.code === "invalid_credentials" ? "Email or password is wrong." : "Sign-in is not available right now. Please try again."); }
    // Full load, so the server sees the new session cookie.
    window.location.assign("/");
  }
  return (
    <div className="w-full max-w-sm">
      <Logo className="mb-10 lg:hidden" />
      <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
      <form onSubmit={handleSubmit(signIn)} className="mt-6 space-y-4" noValidate>
        <Field label="Email" error={errors.email?.message}><Input type="email" autoComplete="username" className="h-10" aria-invalid={!!errors.email} {...register("email")} /></Field>
        <Field label="Password" error={errors.password?.message}><Input type="password" autoComplete="current-password" className="h-10" aria-invalid={!!errors.password} {...register("password")} /></Field>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button type="submit" className="h-10 w-full" disabled={isSubmitting || !!busy}>{isSubmitting && <LoaderCircle className="animate-spin" />}Sign in</Button>
      </form>
      {demo && <div className="mt-8"><p className="mb-2 text-sm text-muted-foreground">Or open the demo as one of these people:</p>
        <ul className="divide-y rounded-lg border">{demo.users.map((u) => <li key={u.email}><button type="button" disabled={!!busy} onClick={() => { setBusy(u.email); void signIn({ email: u.email, password: demo.password }); }} className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-sm hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring">
          <Initials name={u.name} className="size-7" /><span className="flex-1"><span className="block font-medium">{u.name}</span><span className="block text-xs text-muted-foreground">{u.title}</span></span><span className="text-xs text-muted-foreground capitalize">{u.role}</span>{busy === u.email ? <LoaderCircle className="size-4 animate-spin" /> : <ChevronRight className="size-4 text-muted-foreground" />}
        </button></li>)}</ul></div>}
    </div>
  );
}
