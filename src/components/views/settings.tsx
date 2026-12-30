"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { format } from "date-fns";
import { History, X } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import type { GET as Audit } from "@/app/api/audit/route";
import type { GET } from "@/app/api/settings/route";
import type { GET as Team } from "@/app/api/team/route";
import { Empty, Field, Load, ModeTag, PageHeader, Panel } from "@/components/kit";
import { useMe } from "@/components/providers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useApi, useSend, type Result } from "@/lib/api";

const schema = z.object({ name: z.string().trim().min(1, "Enter a name"), monthly_revenue_target: z.number("Enter a number").min(0), target_roas: z.number("Enter a number").positive("Must be above zero"), target_cpl: z.number("Enter a number").positive("Must be above zero") });

function OrgForm({ org, edit }: { org: Result<typeof GET>; edit: boolean }) {
  const { register, handleSubmit, formState: { errors, isDirty } } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema), values: org }), save = useSend<unknown, z.infer<typeof schema>>((body) => ({ url: "/api/settings", method: "PATCH", body }), { refresh: ["settings", "overview", "audit"], success: "Settings saved" });
  return <form className="grid gap-4 sm:grid-cols-2" noValidate onSubmit={handleSubmit((v) => save.mutate(v))}><Field label="Agency name" error={errors.name?.message} className="sm:col-span-2"><Input disabled={!edit} {...register("name")} /></Field><Field label="Monthly revenue target ($)" error={errors.monthly_revenue_target?.message} className="sm:col-span-2"><Input type="number" disabled={!edit} {...register("monthly_revenue_target", { valueAsNumber: true })} /></Field><Field label="Target ROAS" error={errors.target_roas?.message}><Input type="number" step="0.1" disabled={!edit} {...register("target_roas", { valueAsNumber: true })} /></Field><Field label="Target cost per lead ($)" error={errors.target_cpl?.message}><Input type="number" step="1" disabled={!edit} {...register("target_cpl", { valueAsNumber: true })} /></Field>{edit && <Button type="submit" className="w-fit" disabled={!isDirty || save.isPending}>Save settings</Button>}</form>;
}

const THING: Record<string, string> = { profiles: "person", campaigns: "campaign", deals: "deal", documents: "document", business_rules: "rule", alerts: "alert", organizations: "agency settings", departments: "department" }, VERB: Record<string, string> = { insert: "added", update: "changed", delete: "deleted" };
const HIDDEN = new Set(["explanation", "explanation_mode", "metrics", "message", "last_seen_at", "handled_by", "resolved_at", "closed_at", "error", "storage_path"]), text = (v: unknown) => (v === null || v === undefined ? "nothing" : String(v).replaceAll("_", " "));

export function SettingsView() {
  const me = useMe(), edit = me.can("org.manage"), org = useApi<typeof GET>("/api/settings"), team = useApi<typeof Team>("/api/team"), audit = useApi<typeof Audit>(me.can("audit.read") ? "/api/audit" : null), [name, setName] = useState("");
  const add = useSend<unknown>(() => ({ url: "/api/departments", body: { name } }), { refresh: ["team", "audit"], success: "Department added", onSuccess: () => setName("") }), remove = useSend<unknown, string>((id) => ({ url: `/api/departments/${id}`, method: "DELETE" }), { refresh: ["team", "audit"], success: "Department removed" });
  return <><PageHeader title="Settings" description={edit ? "Targets, departments and the history of changes." : "Only administrators can change these."} /><div className="grid items-start gap-5 xl:grid-cols-2"><div className="space-y-5"><Panel title="Agency" hint="Targets are shown on the overview"><Load query={org}>{(o) => <OrgForm org={o} edit={edit} />}</Load></Panel>
    <Panel title="Departments"><Load query={team} height={120}>{(d) => <><ul className="mb-4 divide-y rounded-md border text-sm">{d.departments.map((x) => { const n = d.people.filter((p) => p.department_id === x.id).length; return <li key={x.id} className="flex items-center gap-3 px-3 py-2"><span className="flex-1">{x.name}</span><span className="text-xs text-muted-foreground">{n} {n === 1 ? "person" : "people"}</span>{edit && <Button variant="ghost" size="icon-xs" aria-label={`Remove ${x.name}`} onClick={() => remove.mutate(x.id)}><X /></Button>}</li>; })}</ul>{edit && <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); add.mutate(); }}><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="New department" aria-label="New department" /><Button type="submit" variant="outline" disabled={!name.trim() || add.isPending}>Add</Button></form>}</>}</Load></Panel>
    <Panel title="AI"><div className="flex items-start justify-between gap-4 text-sm"><p className="text-muted-foreground">{me.ai === "claude" ? "Claude writes answers, call reviews and summaries." : "No Claude credential is set on the server, so AI features use fixed rules and quote documents word for word."}</p><ModeTag mode={me.ai} /></div></Panel></div>
    {me.can("audit.read") && <Panel title="Activity history" hint="Recorded by the database for every change" flush><Load query={audit}>{(rows) => rows.length ? <ul className="max-h-[40rem] divide-y overflow-y-auto border-t text-sm">{rows.map((r) => <li key={r.id} className="px-5 py-3"><p><span className="font-medium">{r.actor?.full_name ?? "The system"}</span> {VERB[r.action]} the {THING[r.entity_type] ?? r.entity_type} <span className="font-medium">{r.summary}</span></p>{Object.entries(r.changes as Record<string, { from: unknown; to: unknown }>).filter(([k]) => !HIDDEN.has(k) && !k.endsWith("_id")).slice(0, 4).map(([k, c]) => <p key={k} className="text-xs text-muted-foreground">{k.replaceAll("_", " ")}: {text(c.from)} → {text(c.to)}</p>)}<p className="text-xs text-muted-foreground">{format(new Date(r.created_at), "d MMM, HH:mm")}</p></li>)}</ul> : <Empty icon={History} title="No changes yet" />}</Load></Panel>}</div></>;
}
