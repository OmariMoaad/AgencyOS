import type { Metadata } from "next";
import { WelcomeForm } from "@/components/welcome-form";

export const metadata: Metadata = { title: "Set your password", referrer: "no-referrer" };
export default async function WelcomePage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  return <main className="flex min-h-dvh items-center justify-center bg-card p-6"><WelcomeForm token={(await searchParams).token ?? ""} /></main>;
}
