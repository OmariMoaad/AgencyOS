import type { Metadata } from "next";
import { SalesPerformanceView } from "@/components/views/sales-performance";
import { Gate } from "@/server/page";

export const metadata: Metadata = { title: "Sales Performance" };
export default function Page() { return <Gate needs="sales.read"><SalesPerformanceView /></Gate>; }
