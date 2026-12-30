import type { Metadata } from "next";
import { KnowledgeView } from "@/components/views/knowledge";
import { Gate } from "@/server/page";

export const metadata: Metadata = { title: "AI Knowledge" };
export default function Page() { return <Gate needs="knowledge.read"><KnowledgeView /></Gate>; }
