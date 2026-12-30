import type { Metadata } from "next";
import { ReportsView } from "@/components/views/reports";
import { Gate } from "@/server/page";

export const metadata: Metadata = { title: "Reports" };
export default function Page() { return <Gate needs="bi.read"><ReportsView /></Gate>; }
