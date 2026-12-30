"use client";
import { ExternalLink, FileText, SearchX, Video } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Chat, type ChatMessage } from "@/components/chat";
import { ModeTag, PageHeader, RichText, SubNav } from "@/components/kit";
import { timestamp } from "@/domain/format";
import type { Citation } from "@/server/services/knowledge";
import { cn } from "@/lib/utils";

export const KnowledgeNav = () => <SubNav items={[{ href: "/knowledge", label: "Ask" }, { href: "/knowledge/documents", label: "Documents" }]} />;
interface Meta { mode: string; grounded: boolean; citations: Citation[] }

function Answer({ m }: { m: ChatMessage }) {
  const meta = m.metadata as unknown as Meta, [open, setOpen] = useState<number | null>(null);
  if (!meta.grounded) return <div className="flex gap-3 rounded-md border border-dashed p-4"><SearchX className="mt-0.5 size-4 shrink-0 text-muted-foreground" /><div><p className="font-medium">Not in the knowledge base</p><p className="mt-1 text-muted-foreground">{m.content}</p></div></div>;
  return <div><RichText text={m.content} onCite={(n) => setOpen(open === n ? null : n)} /><div className="mt-4 border-t pt-3"><div className="mb-2 flex items-center justify-between"><p className="text-xs font-medium text-muted-foreground">Sources</p><ModeTag mode={meta.mode} /></div>
    <ul className="space-y-1.5">{meta.citations.map((c) => { const Icon = c.kind === "video" ? Video : FileText; return <li key={c.n} className={cn("rounded-md border text-xs", open === c.n && "border-brand")}><button className="flex w-full items-center gap-2 px-3 py-2 text-left" aria-expanded={open === c.n} onClick={() => setOpen(open === c.n ? null : c.n)}><span className="font-medium text-brand">[{c.n}]</span><Icon className="size-3.5 shrink-0 text-muted-foreground" /><span className="min-w-0 truncate"><span className="font-medium">{c.title}</span><span className="text-muted-foreground">{c.start_seconds !== null ? ` at ${timestamp(c.start_seconds)}` : c.page ? `, page ${c.page}` : c.heading ? `, ${c.heading.split(" › ").pop()}` : ""}</span></span></button>
      {open === c.n && <div className="border-t px-3 py-2.5"><p className="leading-relaxed whitespace-pre-wrap text-muted-foreground">{c.excerpt}{c.excerpt.length >= 400 && "…"}</p><a className="mt-2 inline-flex items-center gap-1 text-brand hover:underline" target="_blank" rel="noreferrer" href={c.source_url ?? `/api/documents/${c.document_id}/file`}><ExternalLink className="size-3" />{c.source_url && c.kind === "video" ? "Open the video" : "Open the document"}</a></div>}</li>; })}</ul></div></div>;
}

export function KnowledgeView() {
  const q = useSearchParams().get("q") ?? undefined;
  return <><PageHeader title="AI Knowledge" description="Answers come only from company documents you are allowed to read." /><KnowledgeNav />
    <Chat kind="knowledge" url="/api/knowledge/ask" initialQuestion={q} renderAnswer={(m) => <Answer m={m} />} placeholder="Ask about a procedure" intro={<><h2 className="text-lg font-semibold">What do you need to know?</h2><p className="mt-1 text-sm text-muted-foreground">Every answer shows the document it came from. If the answer is not written down, the assistant says so.</p></>}
      suggestions={["How do we onboard a new client?", "What is our procedure when a client requests a campaign modification?", "What steps must a sales closer follow?", "What are the agency's campaign launch requirements?", "Where can I find the client reporting procedure?"]} /></>;
}
