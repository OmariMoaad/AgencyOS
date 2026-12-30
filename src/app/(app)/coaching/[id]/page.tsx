import type { Metadata } from "next";
import { CallView } from "@/components/views/call";
import { Gate } from "@/server/page";

export const metadata: Metadata = { title: "Call Report" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) { return <Gate needs="coaching.use"><CallView id={(await params).id} /></Gate>; }
