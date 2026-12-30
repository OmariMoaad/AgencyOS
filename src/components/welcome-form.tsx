"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Field } from "@/components/kit";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabaseBrowser } from "@/lib/supabase-browser";

const schema = z.object({ password: z.string().min(10, "Use at least 10 characters"), again: z.string() }).refine((v) => v.password === v.again, { path: ["again"], message: "The passwords do not match" });

export function WelcomeForm({ token }: { token: string }) {
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema) });
  const [error, setError] = useState<string | null>(null);
  const save = handleSubmit(async ({ password }) => {
    setError(null);
    const { auth } = supabaseBrowser();
    // The token works once. After a failed second step the session is already there, so only the password is retried.
    if (!(await auth.getSession()).data.session) {
      const { error } = await auth.verifyOtp({ token_hash: token, type: "invite" });
      if (error) return setError("This invitation has expired or was already used. Ask your administrator for a new one.");
    }
    const { error } = await auth.updateUser({ password });
    if (error) return setError(error.message);
    window.location.assign("/");
  });
  return <form onSubmit={save} className="w-full max-w-sm space-y-4" noValidate><Logo /><h1 className="pt-4 text-2xl font-semibold tracking-tight">Choose a password</h1><p className="text-sm text-muted-foreground">Then you can open your agency&apos;s workspace.</p>
    <Field label="Password" error={errors.password?.message}><Input type="password" autoComplete="new-password" className="h-10" {...register("password")} /></Field>
    <Field label="Repeat password" error={errors.again?.message}><Input type="password" autoComplete="new-password" className="h-10" {...register("again")} /></Field>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <Button type="submit" className="h-10 w-full" disabled={isSubmitting || !token}>Save and continue</Button></form>;
}
