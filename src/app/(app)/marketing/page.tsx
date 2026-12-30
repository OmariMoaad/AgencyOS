import type { Metadata } from "next";
import { MarketingView } from "@/components/views/marketing";
import { Gate } from "@/server/page";

export const metadata: Metadata = { title: "Marketing" };
export default function Page() { return <Gate needs="marketing.read"><MarketingView /></Gate>; }
