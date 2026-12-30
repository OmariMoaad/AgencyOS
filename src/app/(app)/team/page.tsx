import type { Metadata } from "next";
import { TeamView } from "@/components/views/team";


export const metadata: Metadata = { title: "Team & Access" };
export default function Page() { return <TeamView />; }
