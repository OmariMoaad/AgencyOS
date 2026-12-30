"use client";
import { format, formatDistanceToNow, isPast } from "date-fns";
import { ArrowLeft, ArrowRightLeft, BellRing, Headphones, Mail, NotebookPen, Phone, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { GET } from "@/app/api/deals/[id]/route";
import type { GET as Team } from "@/app/api/team/route";
import { AttributionTag, Empty, Field, Initials, Load, Panel, Pick, PlatformTag } from "@/components/kit";
import { useMe } from "@/components/providers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { money, pct, shortDay } from "@/domain/format";
import { daysSince, isClosed, isStuck, STAGE, STAGES, type Stage } from "@/domain/pipeline";
import { useApi, useSend, type Result } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useMoveDeal } from "./pipeline";

type Deal = Result<typeof GET>;
const KIND = { note: ["Note", NotebookPen], call: ["Call", Phone], email: ["Email", Mail], meeting: ["Meeting", Users], follow_up: ["Reminder", BellRing], stage_change: ["Stage", ArrowRightLeft] } as const;
const stageText = (body: string) => body.split(" → ").map((s) => STAGE[s as Stage]?.label ?? s).join(" → ");

function AddActivity({ id }: { id: string }) {
  const [type, setType] = useState<Exclude<keyof typeof KIND, "stage_change">>("note"), [body, setBody] = useState(""), [due, setDue] = useState("");
  const save = useSend<unknown>(() => ({ url: `/api/deals/${id}/activities`, body: { type, body, due_at: type === "follow_up" && due ? new Date(due).toISOString() : null } }), { refresh: ["deals", "overview"], success: type === "follow_up" ? "Reminder set" : "Added to the history", onSuccess: () => { setBody(""); setDue(""); } });
  return <form className="space-y-3 border-b px-5 pb-5" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}><Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={2} aria-label="What happened?" placeholder={type === "follow_up" ? "What should happen next?" : "What happened?"} />
    <div className="flex flex-wrap gap-2"><Pick label="Type" value={type} onChange={setType} options={(["note", "call", "email", "meeting", "follow_up"] as const).map((k) => ({ value: k, label: KIND[k][0] }))} />{type === "follow_up" && <Input type="datetime-local" aria-label="Remind on" className="w-52" value={due} onChange={(e) => setDue(e.target.value)} />}<Button type="submit" className="ml-auto" disabled={!body.trim() || (type === "follow_up" && !due) || save.isPending}>Add</Button></div></form>;
}

function Details({ d, write }: { d: Deal; write: boolean }) {
  const me = useMe(), team = useApi<typeof Team>("/api/team"), [value, setValue] = useState(String(d.value)), [close, setClose] = useState(d.expected_close_date ?? "");
  const save = useSend<unknown, object>((body) => ({ url: `/api/deals/${d.id}`, method: "PATCH", body }), { refresh: ["deals", "sales", "overview"], success: "Saved" });
  const owners = (team.data?.people ?? []).filter((p) => (p.role_key === "sales" && p.is_active && (me.can("sales.read_all") || p.id === me.id)) || p.id === d.owner_id), changed = Number(value) !== d.value || close !== (d.expected_close_date ?? "");
  return <Panel title="Details"><form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate({ value: Number(value), expected_close_date: close || null }); }}>
    <Field label="Owner"><Pick label="Owner" className="w-full" disabled={!write} value={d.owner_id ?? "none"} onChange={(v) => save.mutate({ owner_id: v === "none" ? null : v })} options={[{ value: "none", label: "No owner" }, ...owners.map((p) => ({ value: p.id, label: p.full_name }))]} /></Field>
    <div className="grid grid-cols-2 gap-3"><Field label="Value ($)"><Input type="number" min={0} disabled={!write} value={value} onChange={(e) => setValue(e.target.value)} /></Field><Field label="Expected close"><Input type="date" disabled={!write} value={close} onChange={(e) => setClose(e.target.value)} /></Field></div>
    {changed && <Button type="submit" size="sm" disabled={value.trim() === "" || Number(value) < 0 || save.isPending}>Save changes</Button>}</form>
    <dl className="mt-5 space-y-2.5 border-t pt-4 text-sm">{[["Contact", d.contact.full_name], ["Company", d.contact.company], ["Email", d.contact.email], ["Created", format(new Date(d.created_at), "d MMM yyyy")], ...(d.lost_reason ? [["Lost because", d.lost_reason]] : [])].map(([k, v]) => v && <div key={k} className="flex justify-between gap-4"><dt className="text-muted-foreground">{k}</dt><dd className="min-w-0 text-right break-words">{v}</dd></div>)}</dl></Panel>;
}

export function DealView({ id }: { id: string }) {
  const me = useMe(), write = me.can("sales.write"), query = useApi<typeof GET>(`/api/deals/${id}`), { move, dialog } = useMoveDeal();
  const done = useSend<unknown, { id: string; done: boolean }>((v) => ({ url: `/api/activities/${v.id}`, method: "PATCH", body: { done: v.done } }), { refresh: ["deals", "overview"] });
  return <><Link href="/sales" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" />Pipeline</Link>
    <Load query={query} height={600}>{(d) => { const at = STAGES.indexOf(d.stage), idle = daysSince(d.last_activity_at); return <>
      <header className="mb-5 flex flex-wrap items-end justify-between gap-4"><div><h1 className="text-2xl font-semibold tracking-tight">{d.title}</h1><p className="mt-1 text-sm text-muted-foreground"><span className="font-medium text-foreground">{money(d.value)}</span> · {STAGE[d.stage].label}{!isClosed(d.stage) && <> · {pct(STAGE[d.stage].probability)} stage probability · <span className={cn(isStuck(d) && "font-medium text-warn")}>last activity {idle === 0 ? "today" : `${idle} days ago`}</span></>}</p></div>
        {write && <div className="flex gap-2">{!isClosed(d.stage) ? <><Button variant="outline" onClick={() => move(d, "lost")}>Lost</Button><Button onClick={() => move(d, d.stage === "negotiation" ? "won" : STAGES[at + 1]!)}>{d.stage === "negotiation" ? "Mark as won" : `Move to ${STAGE[STAGES[at + 1]!].label}`}</Button></> : <Button variant="outline" onClick={() => move(d, "negotiation")}>Reopen</Button>}</div>}</header>
      <ol className="mb-5 flex gap-1 overflow-x-auto" aria-label="Stages">{STAGES.filter((s) => (d.stage === "lost" ? s !== "won" : s !== "lost")).map((s) => { const when = d.history.findLast((h) => h.to_stage === s)?.changed_at, past = d.stage === "lost" ? !!when : STAGES.indexOf(s) <= at; return <li key={s} aria-current={s === d.stage ? "step" : undefined} className="min-w-28 flex-1"><div className={cn("h-1.5 rounded-full", past ? (d.stage === "lost" ? "bg-muted-foreground" : "bg-brand") : "bg-input")} /><p className={cn("mt-1.5 text-xs", s === d.stage ? "font-medium" : "text-muted-foreground")}>{STAGE[s].label}</p><p className="text-xs text-muted-foreground">{when && past ? shortDay(when) : ""}</p></li>; })}</ol>
      <div className="grid gap-5 lg:grid-cols-[1fr_22rem]"><Panel title="Activity" flush>{write && <AddActivity id={id} />}{d.activities.length ? <ul className="divide-y">{d.activities.map((a) => { const [label, Icon] = KIND[a.type]; const open = a.type === "follow_up" && !a.completed_at; return <li key={a.id} className="flex gap-3 px-5 py-3.5 text-sm"><Icon className={cn("mt-0.5 size-4 shrink-0", open ? "text-warn" : "text-muted-foreground")} /><div className="min-w-0 flex-1"><p className={cn("whitespace-pre-wrap", a.completed_at && "text-muted-foreground line-through")}>{a.type === "stage_change" ? stageText(a.body) : a.body}</p><p className="mt-0.5 text-xs text-muted-foreground">{label}{a.author && ` · ${a.author.full_name}`} · {formatDistanceToNow(new Date(a.created_at), { addSuffix: true })}{a.due_at && <span className={cn(open && isPast(new Date(a.due_at)) && "text-destructive")}> · due {format(new Date(a.due_at), "d MMM, HH:mm")}</span>}</p></div>{a.type === "follow_up" && write && <Button size="sm" variant="outline" onClick={() => done.mutate({ id: a.id, done: open })}>{open ? "Done" : "Reopen"}</Button>}</li>; })}</ul> : <Empty icon={NotebookPen} title="No activity yet">Add a note after the first contact.</Empty>}</Panel>
        <div className="space-y-5"><Details key={`${d.value}${d.expected_close_date}`} d={d} write={write} />
          <Panel title="Where this lead came from">{d.lead ? <div className="space-y-3 text-sm"><AttributionTag status={d.lead.attribution} confidence={d.lead.attribution_confidence} />{d.lead.campaign && <p><span className="font-medium">{d.lead.campaign.name}</span><span className="block text-xs text-muted-foreground"><PlatformTag platform={d.lead.campaign.platform} /></span></p>}<p className="text-xs text-muted-foreground">{d.lead.attribution_reason}</p>{d.lead.landing_url && <p className="rounded bg-muted p-2 font-mono text-[11px] break-all text-muted-foreground">{d.lead.landing_url}</p>}</div> : <p className="text-sm text-muted-foreground">No lead is linked to this deal.</p>}</Panel>
          {d.calls.length > 0 && <Panel title="Reviewed calls"><ul className="space-y-2 text-sm">{d.calls.map((c) => <li key={c.id}><Link href={`/coaching/${c.id}`} className="flex items-center gap-2 hover:text-brand hover:underline"><Headphones className="size-4" />{c.title}</Link></li>)}</ul></Panel>}
          {d.owner && <p className="flex items-center gap-2 px-1 text-xs text-muted-foreground"><Initials name={d.owner.full_name} />{d.owner.full_name} owns this deal</p>}</div></div></>; }}</Load>{dialog}</>;
}
