"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { Clock, EllipsisVertical, Plus, Search, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import type { GET, POST } from "@/app/api/deals/route";
import type { GET as Team } from "@/app/api/team/route";
import { Field, Initials, Load, PageHeader, Pick, SubNav } from "@/components/kit";
import { useMe } from "@/components/providers";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { money, shortDay } from "@/domain/format";
import { daysSince, isClosed, isStuck, STAGE, STAGES, STUCK_DAYS, type Stage } from "@/domain/pipeline";
import { useApi, useSend, type Result } from "@/lib/api";
import { cn } from "@/lib/utils";

type Deal = Result<typeof GET>[number];
export const SalesNav = () => <SubNav items={[{ href: "/sales", label: "Board" }, { href: "/sales/performance", label: "Performance and forecast" }]} />;
export const LOST_REASONS = ["Chose another agency", "Budget too small", "No decision", "Bad timing", "Not a fit"];

/** Every way of moving a deal goes through here, so "lost" always asks for a reason. */
export function useMoveDeal() {
  const [losing, setLosing] = useState<{ id: string; title: string } | null>(null), [reason, setReason] = useState(LOST_REASONS[0]!);
  const send = useSend<unknown, { id: string; stage: Stage; lost_reason?: string }>(({ id, ...body }) => ({ url: `/api/deals/${id}`, method: "PATCH", body }), { refresh: ["deals", "sales", "overview"], onSuccess: () => setLosing(null) });
  const move = (d: { id: string; title: string; stage: Stage }, stage: Stage) => { if (stage === d.stage) return; if (stage === "lost") setLosing(d); else send.mutate({ id: d.id, stage }); };
  const dialog = <Dialog open={!!losing} onOpenChange={(o) => !o && setLosing(null)}><DialogContent><DialogHeader><DialogTitle>Why was this deal lost?</DialogTitle><DialogDescription>{losing?.title}. Reasons show up in the performance page.</DialogDescription></DialogHeader><Pick label="Reason" value={reason} onChange={setReason} options={LOST_REASONS.map((r) => ({ value: r, label: r }))} className="w-full" /><Button disabled={send.isPending} onClick={() => losing && send.mutate({ id: losing.id, stage: "lost", lost_reason: reason })}>Mark as lost</Button></DialogContent></Dialog>;
  return { move, dialog, pending: send.isPending ? send.variables : null };
}

function Card({ deal: d, onMove, canMove }: { deal: Deal; onMove: (s: Stage) => void; canMove: boolean }) {
  const idle = daysSince(d.last_activity_at), stuck = isStuck(d);
  return <article draggable={canMove} onDragStart={(e) => { e.dataTransfer.setData("text/deal", d.id); e.dataTransfer.effectAllowed = "move"; }} className={cn("group relative rounded-md border bg-card p-3 text-sm shadow-xs", canMove && "cursor-grab active:cursor-grabbing", stuck && "border-l-3 border-l-amber-500")}>
    <div className="flex items-start gap-1"><Link href={`/sales/deals/${d.id}`} className="min-w-0 flex-1 leading-snug font-medium hover:text-brand hover:underline">{d.title}</Link>
      {canMove && <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon-xs" className="-mt-0.5 -mr-1.5" aria-label={`Move ${d.title}`}><EllipsisVertical /></Button></DropdownMenuTrigger><DropdownMenuContent align="end">{STAGES.filter((s) => s !== d.stage).map((s) => <DropdownMenuItem key={s} onSelect={() => onMove(s)}>Move to {STAGE[s].label}</DropdownMenuItem>)}</DropdownMenuContent></DropdownMenu>}</div>
    <p className="mt-1.5 font-semibold tabular-nums">{money(d.value)}</p>
    <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">{d.owner ? <span className="flex min-w-0 items-center gap-1.5"><Initials name={d.owner.full_name} className="size-5" /><span className="truncate">{d.owner.full_name.split(" ")[0]}</span></span> : <span className="text-warn">No owner</span>}
      <span className={cn("ml-auto flex shrink-0 items-center gap-1", stuck && "font-medium text-warn")}>{stuck ? <TriangleAlert className="size-3" /> : <Clock className="size-3" />}{isClosed(d.stage) ? shortDay(d.closed_at!) : idle === 0 ? "Today" : `${idle}d idle`}</span></div>
  </article>;
}

const dealForm = z.object({ title: z.string().trim().min(1, "Give the deal a name"), value: z.number("Enter an amount").min(0), contact_name: z.string().trim().min(1, "Who is the contact?"), contact_email: z.union([z.literal(""), z.email("Enter a valid email")]), company: z.string(), expected_close_date: z.string(), landing_url: z.union([z.literal(""), z.url("Paste the full address, starting with https://")]), self_reported_source: z.string() });

function NewDeal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const me = useMe(), router = useRouter(), team = useApi<typeof Team>("/api/team"), [owner, setOwner] = useState(me.role === "sales" ? me.id : "none");
  const { register, handleSubmit, formState: { errors } } = useForm<z.infer<typeof dealForm>>({ resolver: zodResolver(dealForm), defaultValues: { contact_email: "", company: "", expected_close_date: "", landing_url: "", self_reported_source: "" } });
  const save = useSend<typeof POST, z.infer<typeof dealForm>>((v) => ({ url: "/api/deals", body: { ...v, owner_id: owner === "none" ? null : owner } }), { refresh: ["deals", "leads", "overview"], success: (r) => `Deal created. Attribution: ${r.attribution.attribution}`, onSuccess: (r) => router.push(`/sales/deals/${r.id}`) });
  const owners = (team.data?.people ?? []).filter((p) => p.role_key === "sales" && p.is_active && (me.can("sales.read_all") || p.id === me.id));
  return <Dialog open={open} onOpenChange={(o) => !o && onClose()}><DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl"><DialogHeader><DialogTitle>New deal</DialogTitle><DialogDescription>Also saves the contact and links the lead to its campaign.</DialogDescription></DialogHeader>
    <form className="grid gap-4 sm:grid-cols-2" noValidate onSubmit={handleSubmit((v) => save.mutate(v))}>
      <Field label="Deal name" error={errors.title?.message} className="sm:col-span-2"><Input placeholder="Cedar Dental – Growth retainer" {...register("title")} /></Field>
      <Field label="Contact" error={errors.contact_name?.message}><Input {...register("contact_name")} /></Field><Field label="Company"><Input {...register("company")} /></Field>
      <Field label="Email" error={errors.contact_email?.message}><Input type="email" {...register("contact_email")} /></Field><Field label="Value in US dollars" error={errors.value?.message}><Input type="number" min={0} {...register("value", { valueAsNumber: true })} /></Field>
      <Field label="Expected close"><Input type="date" {...register("expected_close_date")} /></Field><Field label="Owner"><Pick label="Owner" className="w-full" value={owner} onChange={setOwner} options={[{ value: "none", label: "No owner yet" }, ...owners.map((p) => ({ value: p.id, label: p.full_name }))]} /></Field>
      <Field label="Landing page address" error={errors.landing_url?.message} hint="Optional. UTM values and click IDs in it are used to find the campaign." className="sm:col-span-2"><Input placeholder="https://…?utm_source=google&utm_campaign=brand_search" {...register("landing_url")} /></Field>
      <Field label="How did they hear about us?" hint="Used only when the address has no tracking." className="sm:col-span-2"><Input {...register("self_reported_source")} /></Field>
      <Button type="submit" disabled={save.isPending} className="sm:col-span-2">Create deal</Button></form></DialogContent></Dialog>;
}

export function PipelineView() {
  const me = useMe(), query = useApi<typeof GET>("/api/deals"), { move, dialog, pending } = useMoveDeal(), write = me.can("sales.write");
  const [q, setQ] = useState(""), [owner, setOwner] = useState("all"), [focus, setFocus] = useState<"all" | "stuck" | "month">("all"), [over, setOver] = useState<Stage | null>(null), [creating, setCreating] = useState(false);
  const owners = [...new Map((query.data ?? []).filter((d) => d.owner_id).map((d) => [d.owner_id!, d.owner!.full_name])).entries()];
  return <><PageHeader title="Sales Pipeline" description={me.can("sales.read_all") ? "Every open deal, plus those closed in the last 30 days." : "Your deals and the ones nobody owns yet."}>
    <div className="relative"><Search className="absolute top-2 left-2.5 size-4 text-muted-foreground" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Deal or contact" aria-label="Search deals" className="w-48 bg-card pl-8" /></div>
    {me.can("sales.read_all") && <Pick label="Owner" value={owner} onChange={setOwner} options={[{ value: "all", label: "All owners" }, { value: "none", label: "No owner" }, ...owners.map(([value, label]) => ({ value, label }))]} />}
    <Pick label="Focus" value={focus} onChange={setFocus} options={[{ value: "all", label: "All deals" }, { value: "stuck", label: `Idle ${STUCK_DAYS}+ days` }, { value: "month", label: "Closing this month" }]} />{write && <Button onClick={() => setCreating(true)}><Plus />New deal</Button>}</PageHeader><SalesNav />
    <Load query={query} height={560}>{(deals) => {
      const month = new Date().toISOString().slice(0, 7), text = q.toLowerCase();
      const shown = deals.map((d) => (pending?.id === d.id ? { ...d, stage: pending.stage } : d)).filter((d) => (owner === "all" || (d.owner_id ?? "none") === owner) && (focus === "all" || (focus === "stuck" ? isStuck(d) : d.expected_close_date?.startsWith(month) && !isClosed(d.stage))) && [d.title, d.contact.full_name, d.contact.company].some((x) => x?.toLowerCase().includes(text)));
      return <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-4 lg:-mx-8 lg:px-8">{STAGES.map((s) => { const list = shown.filter((d) => d.stage === s), stuck = list.filter((d) => isStuck(d)).length; return <section key={s} aria-label={STAGE[s].label} onDragOver={(e) => { if (write) { e.preventDefault(); setOver(s); } }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null); }} onDrop={(e) => { e.preventDefault(); setOver(null); const d = deals.find((x) => x.id === e.dataTransfer.getData("text/deal")); if (d) move(d, s); }} className={cn("flex max-h-[calc(100dvh-16rem)] min-h-80 w-60 shrink-0 flex-col rounded-lg bg-secondary/70", over === s && "ring-2 ring-ring")}>
        <header className="px-3 pt-3 pb-2"><div className="flex items-baseline justify-between text-sm"><h2 className="font-medium">{STAGE[s].label}</h2><span className="text-xs text-muted-foreground tabular-nums">{list.length}</span></div><p className="text-xs text-muted-foreground tabular-nums">{money(list.reduce((t, d) => t + d.value, 0), 0)}{stuck > 0 && <span className="text-warn"> · {stuck} idle</span>}</p></header>
        <div className="flex-1 space-y-2 overflow-y-auto px-2 pb-2">{list.map((d) => <Card key={d.id} deal={d} canMove={write} onMove={(to) => move(d, to)} />)}{!list.length && <p className="px-2 py-6 text-center text-xs text-muted-foreground">No deals here</p>}</div></section>; })}</div>;
    }}</Load>{dialog}{creating && <NewDeal open onClose={() => setCreating(false)} />}</>;
}
