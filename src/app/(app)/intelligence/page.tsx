import type { Metadata } from "next";
import { AlertsView } from "@/components/views/alerts";
import { Gate } from "@/server/page";

export const metadata: Metadata = { title: "Business Intelligence" };
export default function Page() { return <Gate needs="bi.read"><AlertsView /></Gate>; }
