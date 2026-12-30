import type { Metadata } from "next";
import { LeadsView } from "@/components/views/leads";
import { Gate } from "@/server/page";

export const metadata: Metadata = { title: "Leads" };
export default function Page() { return <Gate needs="leads.read"><LeadsView /></Gate>; }
