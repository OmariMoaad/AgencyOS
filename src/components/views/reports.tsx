"use client";
import { formatDistanceToNow } from "date-fns";
import { FileBarChart } from "lucide-react";
import type { GET } from "@/app/api/reports/route";
import { Delta, Empty, Load, ModeTag, PageHeader, Panel, Stat, StatStrip } from "@/components/kit";
import { useMe } from "@/components/providers";
import { Button } from "@/components/ui/button";
import { money, num, shortDay, times } from "@/domain/format";
import { useApi, useSend } from "@/lib/api";
import type { ReportMetrics } from "@/server/services/intelligence";
import { BiNav } from "./alerts";

export function ReportsView() {
  const me = useMe(), query = useApi<typeof GET>("/api/reports"), make = useSend<unknown, "daily" | "weekly">((period) => ({ url: "/api/reports", body: { period } }), { refresh: ["reports"], success: "Report ready" });
  return <><PageHeader title="Business Intelligence" description="Daily and weekly summaries, written every night from the calculated numbers.">{me.can("bi.manage") && (["daily", "weekly"] as const).map((p) => <Button key={p} variant="outline" disabled={make.isPending} onClick={() => make.mutate(p)}>{p === "daily" ? "Daily report now" : "Weekly report now"}</Button>)}</PageHeader><BiNav />
    <Load query={query} height={420}>{(rows) => rows.length ? <div className="space-y-5">{rows.map((r) => { const m = r.metrics as unknown as ReportMetrics; return <Panel key={r.id} title={r.period === "daily" ? `Daily report, ${shortDay(r.period_start)}` : `Weekly report, ${shortDay(r.period_start)} to ${shortDay(r.period_end)}`} hint={`Written ${formatDistanceToNow(new Date(r.created_at), { addSuffix: true })}`} action={<ModeTag mode={r.mode} />}><p className="mb-4 max-w-3xl text-sm leading-relaxed whitespace-pre-wrap">{r.summary}</p>
      <StatStrip><Stat label="Revenue won" value={money(m.revenue.now)} note={<Delta value={m.revenue.change} />} /><Stat label="Deals won" value={m.won.now} note={<Delta value={m.won.change} />} /><Stat label="New leads" value={num(m.leads.now)} note={<Delta value={m.leads.change} />} /><Stat label="Ad spend" value={money(m.spend.now)} note={<Delta value={m.spend.change} goodWhen="neither" />} /><Stat label="Cost per lead" value={money(m.cpl.now)} note={<Delta value={m.cpl.change} goodWhen="down" />} /><Stat label="ROAS" value={times(m.roas.now)} note={<Delta value={m.roas.change} />} /></StatStrip></Panel>; })}</div> : <Panel><Empty icon={FileBarChart} title="No reports yet">The first one is written tonight, or create one now.</Empty></Panel>}</Load></>;
}
