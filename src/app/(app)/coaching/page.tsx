import type { Metadata } from "next";
import { CoachingView } from "@/components/views/coaching";
import { Gate } from "@/server/page";

export const metadata: Metadata = { title: "Call Coaching" };
export default function Page() { return <Gate needs="coaching.use"><CoachingView /></Gate>; }
