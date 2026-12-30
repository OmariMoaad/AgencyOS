"use client";
import { format } from "date-fns";
import { Headphones, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { GET, POST } from "@/app/api/calls/route";
import type { GET as Deals } from "@/app/api/deals/route";
import type { GET as Team } from "@/app/api/team/route";
import { RankBars } from "@/components/charts";
import { Empty, Field, Load, ModeTag, PageHeader, Panel, Pick } from "@/components/kit";
import { useMe } from "@/components/providers";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { CATEGORIES, type Assessment, type Category } from "@/domain/coaching";
import { isClosed } from "@/domain/pipeline";
import { useApi, useSend } from "@/lib/api";
import { cn } from "@/lib/utils";

/** Score colours always come with the number, never alone. */
export const scoreTone = (n: number) => (n >= 70 ? "text-good" : n >= 50 ? "text-warn" : "text-destructive");
export const scoreFill = (n: number) => (n >= 70 ? "var(--brand)" : n >= 50 ? "#c98a00" : "var(--destructive)");
export const Score = ({ value, className }: { value: number; className?: string }) => <span className={cn("font-semibold tabular-nums", scoreTone(value), className)}>{value}<span className="text-[0.7em] font-normal text-muted-foreground">/100</span></span>;

function NewCall({ onClose }: { onClose: () => void }) {
  const me = useMe(), router = useRouter(), all = me.can("coaching.read_all"), team = useApi<typeof Team>("/api/team"), deals = useApi<typeof Deals>("/api/deals");
  const [title, setTitle] = useState(""), [closer, setCloser] = useState(me.role === "sales" ? me.id : ""), [deal, setDeal] = useState("none"), [text, setText] = useState("");
  const send = useSend<typeof POST>(() => ({ url: "/api/calls", body: { title, closer_id: closer, deal_id: deal === "none" ? null : deal, transcript: text } }), { refresh: ["calls"], success: (r) => (r.analyzed ? "Call reviewed" : "Call saved, but the review failed. Try again from its page."), onSuccess: (r) => router.push(`/coaching/${r.id}`) });
  const closers = (team.data?.people ?? []).filter((p) => p.role_key === "sales" && (all || p.id === me.id)), open = (deals.data ?? []).filter((d) => !isClosed(d.stage) && (!closer || d.owner_id === closer));
  return <Dialog open onOpenChange={(o) => !o && onClose()}><DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl"><DialogHeader><DialogTitle>Review a call</DialogTitle><DialogDescription>Paste a transcript, upload a text file, or type the conversation. Audio needs a transcription provider, which is not connected.</DialogDescription></DialogHeader>
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); send.mutate(); }}><Field label="Title"><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Discovery call with Cedar Dental" /></Field>
      <div className="grid gap-3 sm:grid-cols-2"><Field label="Closer"><Pick label="Closer" className="w-full" value={closer} onChange={(v) => { setCloser(v); setDeal("none"); }} options={closers.map((p) => ({ value: p.id, label: p.full_name }))} /></Field><Field label="Deal (optional)"><Pick label="Deal" className="w-full" value={deal} onChange={setDeal} options={[{ value: "none", label: "No deal" }, ...open.map((d) => ({ value: d.id, label: d.title }))]} /></Field></div>
      <Field label="Transcript" hint="One line per turn, with the name first. Example: Priya: What made you call us today?"><Textarea rows={11} className="max-h-80 font-mono text-xs" value={text} onChange={(e) => setText(e.target.value)} /></Field>
      <div className="flex flex-wrap items-center justify-between gap-3"><Input type="file" accept=".txt,.md,.vtt,.srt" aria-label="Upload a transcript file" className="w-64" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { setText((await f.text()).slice(0, 200_000)); if (!title) setTitle(f.name.replace(/\.\w+$/, "")); } }} /><Button type="submit" disabled={!title.trim() || !closer || text.trim().length < 100 || send.isPending}>{send.isPending ? "Reviewing the call" : "Review call"}</Button></div></form></DialogContent></Dialog>;
}

export function CoachingView() {
  const me = useMe(), query = useApi<typeof GET>("/api/calls"), [who, setWho] = useState("all"), [adding, setAdding] = useState(false);
  return <><PageHeader title="Call Coaching" description={me.can("coaching.read_all") ? "Sales calls reviewed against the playbook, with feedback for each closer." : "Your calls, reviewed against the sales playbook."}><Button onClick={() => setAdding(true)}><Plus />Review a call</Button></PageHeader>
    <Load query={query} height={480}>{(calls) => {
      const people = [...new Map(calls.map((c) => [c.closer.id, c.closer.full_name])).entries()], shown = calls.filter((c) => who === "all" || c.closer.id === who), latest = shown.flatMap((c) => (c.call_analyses[0] ? [{ c, a: c.call_analyses[0] }] : []));
      const averages = (Object.keys(CATEGORIES) as Category[]).map((k) => { const s = latest.map(({ a }) => (a.assessment as unknown as Assessment).categories.find((x) => x.category === k)!.score); return { key: k, label: CATEGORIES[k], value: s.length ? Math.round(s.reduce((x, y) => x + y, 0) / s.length) : 0 }; }).sort((a, b) => a.value - b.value);
      return !calls.length ? <Panel><Empty icon={Headphones} title="No calls yet" action={<Button onClick={() => setAdding(true)}>Review a call</Button>}>Add a transcript to get the first review.</Empty></Panel> : <div className="grid gap-5 xl:grid-cols-[1fr_22rem]">
        <Panel title="Calls" flush action={people.length > 1 && <Pick label="Closer" value={who} onChange={setWho} options={[{ value: "all", label: "All closers" }, ...people.map(([value, label]) => ({ value, label }))]} />}><Table className="border-t"><TableHeader><TableRow><TableHead className="pl-5">Call</TableHead><TableHead>Closer</TableHead><TableHead>Date</TableHead><TableHead className="text-right">Score</TableHead><TableHead className="pr-5">Review</TableHead></TableRow></TableHeader><TableBody>{shown.map((c) => <TableRow key={c.id}><TableCell className="pl-5 whitespace-normal"><Link className="font-medium hover:text-brand hover:underline" href={`/coaching/${c.id}`}>{c.title}</Link></TableCell><TableCell>{c.closer.full_name}</TableCell><TableCell className="whitespace-nowrap text-muted-foreground">{format(new Date(c.called_at), "d MMM")}</TableCell><TableCell className="text-right">{c.call_analyses[0] ? <Score value={c.call_analyses[0].overall_score} /> : "–"}</TableCell><TableCell className="pr-5">{c.call_analyses[0] ? <ModeTag mode={c.call_analyses[0].mode} /> : <span className="text-xs text-muted-foreground">Not reviewed</span>}</TableCell></TableRow>)}</TableBody></Table></Panel>
        {latest.length > 0 && <Panel title="Where to coach first" hint={`Average of ${latest.length} reviewed ${latest.length === 1 ? "call" : "calls"}, weakest first`}><RankBars format={(n) => String(n)} rows={averages.map((r) => ({ ...r, color: scoreFill(r.value) }))} /></Panel>}</div>; }}</Load>{adding && <NewCall onClose={() => setAdding(false)} />}</>;
}
