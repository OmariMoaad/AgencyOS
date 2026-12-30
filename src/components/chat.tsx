"use client";
import { ArrowUp, History, LoaderCircle, Plus, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { GET as List } from "@/app/api/conversations/route";
import type { GET as Messages } from "@/app/api/conversations/[id]/route";
import { Load } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useApi, useSend, type Result } from "@/lib/api";
import { cn } from "@/lib/utils";

export type ChatMessage = Result<typeof Messages>[number];

/** Conversation list, thread and input. What an answer looks like is up to the module using it. */
export function Chat({ kind, url, renderAnswer, intro, suggestions, placeholder, initialQuestion }: { kind: "knowledge" | "analyst"; url: string; renderAnswer: (m: ChatMessage) => React.ReactNode; intro: React.ReactNode; suggestions: string[]; placeholder: string; initialQuestion?: string }) {
  const [active, setActive] = useState<string | null>(null), [text, setText] = useState(initialQuestion ?? ""), [showList, setShowList] = useState(false), last = useRef<HTMLParagraphElement>(null), box = useRef<HTMLDivElement>(null);
  const list = useApi<typeof List>(`/api/conversations?kind=${kind}`), thread = useApi<typeof Messages>(active && `/api/conversations/${active}`);
  const ask = useSend<never, string>((question) => ({ url, body: { question, ...(active && { conversation_id: active }) } }), { refresh: ["conversations"], onSuccess: (r) => { setActive((r as { conversation_id: string }).conversation_id); setText(""); } });
  const remove = useSend<unknown, string>((id) => ({ url: `/api/conversations/${id}`, method: "DELETE" }), { refresh: ["conversations"], success: "Conversation deleted", onSuccess: (_, id) => { if (id === active) setActive(null); } });
  const messages = active ? (thread.data ?? []) : [], waiting = ask.isPending ? ask.variables : null;
  useEffect(() => { if (last.current) box.current?.scrollTo({ top: last.current.offsetTop - 20 }); }, [messages.length, waiting]);
  const lastQuestion = messages.findLast((m) => m.role === "user")?.id;
  const send = (q: string) => { if (q.trim().length > 1 && !ask.isPending) ask.mutate(q.trim()); };
  return <div className="grid h-[calc(100dvh-15.5rem)] min-h-[30rem] overflow-hidden rounded-lg border bg-card lg:grid-cols-[15rem_1fr]">
    <aside className={cn("flex min-h-0 flex-col border-r bg-background/60 max-lg:hidden", showList && "max-lg:flex")}><div className="p-3"><Button variant="outline" className="w-full" onClick={() => { setActive(null); setText(""); setShowList(false); }}><Plus />New question</Button></div>
      <Load query={list}>{(rows) => <ul className="flex-1 space-y-0.5 overflow-y-auto px-2 pb-2 text-sm">{rows.map((c) => <li key={c.id} className={cn("group flex items-center rounded-md hover:bg-muted", c.id === active && "bg-muted font-medium")}><button className="min-w-0 flex-1 truncate px-2.5 py-2 text-left" onClick={() => { setActive(c.id); setShowList(false); }}>{c.title}</button><Button variant="ghost" size="icon-xs" className="mr-1 text-muted-foreground opacity-0 group-focus-within:opacity-100 group-hover:opacity-100" aria-label={`Delete ${c.title}`} onClick={() => remove.mutate(c.id)}><Trash2 /></Button></li>)}{!rows.length && <li className="px-2.5 py-2 text-xs text-muted-foreground">Your questions will be listed here.</li>}</ul>}</Load></aside>
    <div className={cn("flex min-h-0 min-w-0 flex-col", showList && "max-lg:hidden")}><Button variant="ghost" size="sm" className="m-2 self-start lg:hidden" onClick={() => setShowList(true)}><History />Earlier questions</Button>
      <div ref={box} className="relative flex-1 overflow-y-auto"><div className="mx-auto max-w-3xl space-y-7 px-5 py-6">{!active && !waiting && <div className="pt-4">{intro}<div className="mt-5 flex flex-col items-start gap-2">{suggestions.map((s) => <button key={s} onClick={() => send(s)} className="rounded-md border px-3 py-2 text-left text-sm hover:border-brand hover:bg-brand-soft">{s}</button>)}</div></div>}
        {active && thread.isError && <p className="text-sm text-destructive">{thread.error.message}</p>}
        {messages.map((m) => m.role === "user" ? <p key={m.id} ref={m.id === lastQuestion && !waiting ? last : undefined} className="ml-auto w-fit max-w-[80%] rounded-lg bg-primary px-3.5 py-2 text-sm whitespace-pre-wrap text-primary-foreground">{m.content}</p> : <div key={m.id} className="text-sm">{renderAnswer(m)}</div>)}
        {waiting && <><p ref={last} className="ml-auto w-fit max-w-[80%] rounded-lg bg-primary px-3.5 py-2 text-sm text-primary-foreground">{waiting}</p><p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><LoaderCircle className="size-4 animate-spin" />Looking it up</p></>}</div></div>
      <form className="border-t p-3" onSubmit={(e) => { e.preventDefault(); send(text); }}><div className="mx-auto flex max-w-3xl items-end gap-2"><Textarea value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(text); } }} rows={1} maxLength={1000} placeholder={placeholder} aria-label="Your question" className="max-h-40 min-h-10" /><Button type="submit" size="icon-lg" className="size-10" aria-label="Send" disabled={text.trim().length < 2 || ask.isPending}><ArrowUp /></Button></div></form></div></div>;
}
