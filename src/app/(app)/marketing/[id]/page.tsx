import type { Metadata } from "next";
import { CampaignView } from "@/components/views/marketing";
import { Gate } from "@/server/page";

export const metadata: Metadata = { title: "Campaign" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) { return <Gate needs="marketing.read"><CampaignView id={(await params).id} /></Gate>; }
