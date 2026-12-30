import type { Metadata } from "next";
import { AnalystView } from "@/components/views/analyst";
import { Gate } from "@/server/page";

export const metadata: Metadata = { title: "AI Analyst" };
export default function Page() { return <Gate needs="bi.read"><AnalystView /></Gate>; }
