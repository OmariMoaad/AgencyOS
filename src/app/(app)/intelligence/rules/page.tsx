import type { Metadata } from "next";
import { RulesView } from "@/components/views/rules";
import { Gate } from "@/server/page";

export const metadata: Metadata = { title: "Rules" };
export default function Page() { return <Gate needs="bi.manage"><RulesView /></Gate>; }
