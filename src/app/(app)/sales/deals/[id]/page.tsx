import type { Metadata } from "next";
import { DealView } from "@/components/views/deal";
import { Gate } from "@/server/page";

export const metadata: Metadata = { title: "Deal" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) { return <Gate needs="sales.read"><DealView id={(await params).id} /></Gate>; }
