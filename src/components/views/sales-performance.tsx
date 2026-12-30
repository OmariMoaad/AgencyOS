"use client";
import { TriangleAlert } from "lucide-react";
import { useState } from "react";
import type { GET } from "@/app/api/sales/performance/route";
import { ColumnsChart, RankBars } from "@/components/charts";
import { Load, PageHeader, Panel, Stat, StatStrip } from "@/components/kit";
import { initialRange, RangeFilter } from "@/components/range-filter";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { money, moneyShort, num, pct } from "@/domain/format";
import { OPEN_STAGES, STAGE } from "@/domain/pipeline";
import { useApi } from "@/lib/api";
import { cn } from "@/lib/utils";
import { SalesNav } from "./pipeline";

const month = (m: string) => new Date(`${m}-01`).toLocaleDateString("en-US", { month: "short", year: "2-digit", timeZone: "UTC" });

export function SalesPerformanceView() {
  const [range, setRange] = useState(initialRange(90)), query = useApi<typeof GET>(`/api/sales/performance?from=${range.from}&to=${range.to}`);
  return <><PageHeader title="Sales Pipeline" description="What closed, what is coming, and the stage that loses most deals."><RangeFilter value={range} onChange={setRange} /></PageHeader><SalesNav />
    <Load query={query} height={620}>{(d) => <div className="space-y-5"><StatStrip><Stat label="Revenue won" value={money(d.summary.revenue)} /><Stat label="Deals won" value={d.summary.won} /><Stat label="Deals lost" value={d.summary.lost} /><Stat label="Win rate" value={pct(d.summary.win_rate)} help="Won divided by all deals closed in this period." /><Stat label="Open deals" value={d.summary.open_deals} /><Stat label="Open value" value={money(d.summary.open_value)} /></StatStrip>
      <Panel title="Stage by stage" hint="Deals created in this period. Some are still open, so recent stages can still rise.">{d.worst && <p className="mb-4 flex items-start gap-2 rounded-md bg-amber-50 px-3 py-2.5 text-sm"><TriangleAlert className="mt-0.5 size-4 shrink-0 text-warn" /><span><strong className="font-medium">Biggest loss: {STAGE[d.worst.from].label} to {STAGE[d.worst.to].label}.</strong> Only {pct(d.worst.conversion)} of deals continue.</span></p>}
        <ol className="space-y-1.5">{d.steps.map((s) => { const bad = d.worst?.to === s.stage; return <li key={s.stage} className="grid grid-cols-[8.5rem_1fr_3.5rem] items-center gap-3 text-sm sm:grid-cols-[9rem_1fr_3.5rem_7rem_7rem]"><span>{STAGE[s.stage].label}</span><span className="h-6 rounded bg-muted"><span className={cn("flex h-full min-w-8 items-center rounded px-2 text-xs font-medium text-white tabular-nums", bad ? "bg-amber-700" : "bg-brand")} style={{ width: `${(s.reached / Math.max(1, d.steps[0]!.reached)) * 100}%` }}>{s.reached}</span></span><span className={cn("text-right tabular-nums", bad && "font-semibold text-warn")}>{pct(s.conversion)}</span><span className="hidden text-right text-xs text-muted-foreground sm:block">{s.avg_days === null ? "" : `${num(s.avg_days)} days avg`}</span><span className="hidden text-right text-xs text-muted-foreground sm:block">{OPEN_STAGES.includes(s.stage) ? `${s.open_now} open` : ""}</span></li>; })}</ol></Panel>
      <div className="grid gap-5 xl:grid-cols-3"><Panel title="Forecast" hint="Open deals by expected close. Weighted by the default probability of each stage" className="xl:col-span-2"><ColumnsChart data={d.forecast.map((f) => ({ ...f, month: month(f.month) }))} x="month" format={(n) => money(n, 0)} axisFormat={moneyShort} series={[{ key: "weighted", label: "Weighted forecast", color: "var(--brand)" }, { key: "total", label: "Full value", color: "var(--input)" }]} /></Panel><Panel title="Why deals are lost"><RankBars format={num} rows={d.lostReasons.map((r) => ({ key: r.reason, label: r.reason, value: r.count, color: "var(--muted-foreground)", note: pct(r.count / d.summary.lost) }))} /></Panel></div>
      <Panel title="Closers" flush><Table className="border-t"><TableHeader><TableRow><TableHead className="pl-5">Closer</TableHead>{["Revenue", "Won", "Lost", "Win rate", "Average deal", "Days to win", "Open deals", "Open value"].map((h) => <TableHead key={h} className="text-right last:pr-5">{h}</TableHead>)}</TableRow></TableHeader><TableBody>{d.closers.map((c) => <TableRow key={c.id} className="tabular-nums"><TableCell className="pl-5 font-medium">{c.name}</TableCell>{[money(c.revenue), c.won, c.lost, pct(c.win_rate), money(c.average_deal, 0), num(c.average_days), c.open_deals, money(c.open_value)].map((v, i) => <TableCell key={i} className="text-right last:pr-5">{v}</TableCell>)}</TableRow>)}</TableBody></Table></Panel></div>}</Load></>;
}
