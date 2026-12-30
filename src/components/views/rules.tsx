"use client";
import { useState } from "react";
import type { GET } from "@/app/api/rules/route";
import { Load, PageHeader, Panel, Pick } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { RULE_INFO, type RuleType, type Severity } from "@/domain/rules";
import { useApi, useSend, type Result } from "@/lib/api";
import { cn } from "@/lib/utils";
import { BiNav } from "./alerts";

type Rule = Result<typeof GET>[number];
function Row({ rule }: { rule: Rule }) {
  const info = RULE_INFO[rule.type as RuleType], [limit, setLimit] = useState(String(rule.threshold)), [days, setDays] = useState(String(rule.window_days)), [severity, setSeverity] = useState(rule.severity as Severity);
  const save = useSend<unknown, object>((body) => ({ url: `/api/rules/${rule.id}`, method: "PATCH", body }), { refresh: ["rules"], success: "Rule saved. It applies from the next check" });
  const changed = Number(limit) !== rule.threshold || Number(days) !== rule.window_days || severity !== rule.severity, ok = Number(limit) > 0 && Number.isInteger(Number(days)) && Number(days) >= 1 && Number(days) <= 90;
  return <li className={cn("grid items-center gap-x-6 gap-y-3 px-5 py-4 lg:grid-cols-[auto_1fr_auto]", !rule.enabled && "bg-muted/60")}><Switch checked={rule.enabled} onCheckedChange={(enabled) => save.mutate({ enabled })} aria-label={`${rule.name} on or off`} /><div className={cn(!rule.enabled && "opacity-60")}><p className="text-sm font-medium">{rule.name}</p><p className="text-xs text-muted-foreground">{info.help}</p></div>
    <form className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground" onSubmit={(e) => { e.preventDefault(); if (ok) save.mutate({ threshold: Number(limit), window_days: Number(days), severity }); }}><Input aria-label="Threshold" type="number" step="any" min={0} value={limit} onChange={(e) => setLimit(e.target.value)} className="w-20 text-right" /><span className="w-44">{info.unit}</span>{info.windowed ? <span className="flex items-center gap-2">over<Input aria-label="Days" type="number" min={1} max={90} value={days} onChange={(e) => setDays(e.target.value)} className="w-16 text-right" />days</span> : <span className="w-[8.3rem]" />}<Pick label="Severity" value={severity} onChange={setSeverity} className="w-28" options={[{ value: "critical", label: "Critical" }, { value: "warning", label: "Warning" }, { value: "info", label: "Info" }]} /><Button type="submit" size="sm" variant={changed ? "default" : "outline"} disabled={!changed || !ok || save.isPending}>Save</Button></form></li>;
}
export function RulesView() {
  const query = useApi<typeof GET>("/api/rules");
  return <><PageHeader title="Business Intelligence" description="Decide what counts as a problem. Rules run every night and whenever you press Check now." /><BiNav /><Panel title="Rules" flush><Load query={query} height={420}>{(rows) => <ul className="divide-y border-t">{rows.map((r) => <Row key={`${r.id}${r.updated_at}`} rule={r} />)}</ul>}</Load></Panel></>;
}
