import type { Metadata } from "next";
import { PipelineView } from "@/components/views/pipeline";
import { Gate } from "@/server/page";

export const metadata: Metadata = { title: "Sales Pipeline" };
export default function Page() { return <Gate needs="sales.read"><PipelineView /></Gate>; }
