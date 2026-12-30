import type { Metadata } from "next";
import { IntegrationsView } from "@/components/views/integrations";
import { Gate } from "@/server/page";

export const metadata: Metadata = { title: "Integrations" };
export default function Page() { return <Gate needs="integrations.read"><IntegrationsView /></Gate>; }
