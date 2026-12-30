import type { Metadata } from "next";
import { DocumentsView } from "@/components/views/documents";
import { Gate } from "@/server/page";

export const metadata: Metadata = { title: "Documents" };
export default function Page() { return <Gate needs="knowledge.read"><DocumentsView /></Gate>; }
