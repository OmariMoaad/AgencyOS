"use client";
import { formatDistanceToNow } from "date-fns";
import { CircleCheck, Radar, Sparkles } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { GET, POST } from "@/app/api/alerts/route";
import { Empty, Load, ModeTag, PageHeader, Panel, Pick, SeverityTag, SubNav } from "@/components/kit";
import { useMe } from "@/components/providers";
import { Button } from "@/components/ui/button";
import { money, num, pct } from "@/domain/format";
import { SEVERITY_RANK } from "@/domain/rules";
import { useApi, useSend, type Result } from "@/lib/api";

export const BiNav = () => <SubNav items={[{ href: "/intelligence", label: "Alerts" }, { href: "/intelligence/analyst", label: "AI analyst" }, { href: "/intelligence/reports", label: "Reports" }, { href: "/intelligence/rules", label: "Rules" }]} />;
type Alert = Result<typeof GET>[number];
const RATE = /change|increase|overspend|gap|rate|ctr/, MONEY = /spend$|budget|cpl|revenue|value/;
const show = (k: string, v: number | null) => (v === null ? "–" : RATE.test(k) ? pct(v, k.includes("ctr") ? 2 : 0) : MONEY.test(k) ? money(v) : num(v));
const name = (k: string) => { const s = k.replace(/_before$/, " before").replaceAll("_", " ").replace("cpl", "cost per lead").replace("ctr", "CTR").replace("roas", "ROAS"); return s[0]!.toUpperCase() + s.slice(1); };

function Item({ a, manage }: { a: Alert; manage: boolean }) {
  const refresh = ["alerts", "overview"], explain = useSend<unknown>(() => ({ url: `/api/alerts/${a.id}` }), { refresh }), set = useSend<unknown, "acknowledged" | "resolved">((status) => ({ url: `/api/alerts/${a.id}`, method: "PATCH", body: { status } }), { refresh, success: "Alert updated" });
  return <li className="px-5 py-5"><div className="flex flex-wrap items-center gap-x-3 gap-y-1"><SeverityTag severity={a.severity} /><h3 className="font-medium">{a.link ? <Link href={a.link} className="hover:text-brand hover:underline">{a.title}</Link> : a.title}</h3><span className="ml-auto text-xs text-muted-foreground">{a.status === "acknowledged" && `${a.handler?.full_name ?? "Someone"} is on it · `}{a.status === "resolved" ? `Closed ${formatDistanceToNow(new Date(a.resolved_at!), { addSuffix: true })}` : `Raised ${formatDistanceToNow(new Date(a.created_at), { addSuffix: true })}`}</span></div>
    <p className="mt-2 max-w-3xl text-sm">{a.message}</p>
    {a.status !== "resolved" && <div className="mt-4 grid gap-5 md:grid-cols-[1fr_1.3fr]"><dl className="space-y-1 text-xs">{Object.entries(a.metrics as Record<string, number | null>).map(([k, v]) => <div key={k} className="flex justify-between gap-4 border-b border-dashed pb-1"><dt className="text-muted-foreground">{name(k)}</dt><dd className="font-medium tabular-nums">{show(k, v)}</dd></div>)}</dl>
      <div className="text-sm"><p className="mb-1.5 text-xs font-medium text-muted-foreground">Suggested actions</p><ul className="space-y-1">{a.suggested_actions.map((s) => <li key={s} className="flex gap-2"><span className="text-brand">→</span>{s}</li>)}</ul></div></div>}
    {a.explanation && <div className="mt-4 rounded-md bg-muted p-3.5 text-sm"><div className="mb-1.5"><ModeTag mode={a.explanation_mode!} /></div><p className="leading-relaxed whitespace-pre-wrap">{a.explanation}</p></div>}
    {manage && a.status !== "resolved" && <div className="mt-4 flex flex-wrap gap-2">{!a.explanation && <Button size="sm" variant="outline" disabled={explain.isPending} onClick={() => explain.mutate()}><Sparkles />{explain.isPending ? "Explaining" : "Explain"}</Button>}{a.status === "open" && <Button size="sm" variant="outline" onClick={() => set.mutate("acknowledged")}>I&apos;m on it</Button>}<Button size="sm" variant="outline" onClick={() => set.mutate("resolved")}>Close alert</Button></div>}</li>;
}

export function AlertsView() {
  const me = useMe(), query = useApi<typeof GET>("/api/alerts"), [tab, setTab] = useState<"open" | "history">("open"), [severity, setSeverity] = useState("all");
  const run = useSend<typeof POST>(() => ({ url: "/api/alerts" }), { refresh: ["alerts", "overview", "notifications"], success: (r) => `${r.checked} rules checked: ${r.created} new, ${r.updated} still open, ${r.resolved} closed` });
  return <><PageHeader title="Business Intelligence" description="Rules compare real numbers with your limits. The AI explains findings and never supplies the figures.">{me.can("bi.manage") && <Button onClick={() => run.mutate()} disabled={run.isPending}><Radar />{run.isPending ? "Checking" : "Check now"}</Button>}</PageHeader><BiNav />
    <Panel title="Alerts" flush action={<div className="flex gap-2"><Pick label="Status" value={tab} onChange={setTab} options={[{ value: "open", label: "Open" }, { value: "history", label: "History" }]} /><Pick label="Severity" value={severity} onChange={setSeverity} options={[{ value: "all", label: "Any severity" }, { value: "critical", label: "Critical" }, { value: "warning", label: "Warning" }, { value: "info", label: "Info" }]} /></div>}>
      <Load query={query} height={480}>{(all) => { const rows = all.filter((a) => (a.status === "resolved") === (tab === "history") && (severity === "all" || a.severity === severity)); if (tab === "open") rows.sort((a, b) => SEVERITY_RANK[a.severity]! - SEVERITY_RANK[b.severity]!); return rows.length ? <ul className="divide-y border-t">{rows.map((a) => <Item key={a.id} a={a} manage={me.can("bi.manage")} />)}</ul> : <Empty icon={CircleCheck} title={tab === "open" ? "No open alerts" : "No closed alerts"}>{tab === "open" ? "Every rule is within its limits." : "Closed alerts are kept here."}</Empty>; }}</Load></Panel></>;
}
