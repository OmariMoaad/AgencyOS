"use client";
import { Chat, type ChatMessage } from "@/components/chat";
import { ModeTag, PageHeader, RichText } from "@/components/kit";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Evidence } from "@/server/services/analyst";
import { cn } from "@/lib/utils";
import { BiNav } from "./alerts";

function Answer({ m }: { m: ChatMessage }) {
  const { mode, evidence } = m.metadata as unknown as { mode: string; evidence: Evidence[] };
  return <div className="space-y-4"><RichText text={m.content} />{evidence.map((e, i) => <figure key={i} className="overflow-hidden rounded-md border"><figcaption className="border-b bg-muted px-3 py-2 text-xs font-medium">{e.title}</figcaption><Table className="text-xs"><TableHeader><TableRow>{e.columns.map((c, j) => <TableHead key={j} className={cn("h-8", j > 0 && typeof e.rows[0]?.[j] === "number" && "text-right")}>{c}</TableHead>)}</TableRow></TableHeader><TableBody>{e.rows.slice(0, 15).map((r, j) => <TableRow key={j}>{r.map((v, k) => <TableCell key={k} className={cn("py-1.5 tabular-nums", k === 0 && "font-medium", typeof v === "number" && "text-right", typeof v === "string" && v.length > 45 && "min-w-64 whitespace-normal")}>{v}</TableCell>)}</TableRow>)}</TableBody></Table></figure>)}<ModeTag mode={mode} /></div>;
}

export const AnalystView = () => <><PageHeader title="Business Intelligence" description="Ask about performance. Every answer comes with the numbers it is based on." /><BiNav />
  <Chat kind="analyst" url="/api/analyst/ask" renderAnswer={(m) => <Answer m={m} />} placeholder="Ask about campaigns, revenue or the pipeline" intro={<><h2 className="text-lg font-semibold">What would you like to check?</h2><p className="mt-1 text-sm text-muted-foreground">The analyst reads your data through six fixed reports. It cannot run its own database queries or change anything.</p></>}
    suggestions={["Which campaigns are generating the highest acquisition costs?", "Why did revenue change this week?", "Which sales stage has the highest drop-off?", "Which campaigns should we investigate first?"]} /></>;
