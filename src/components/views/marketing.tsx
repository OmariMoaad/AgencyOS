"use client";
import { ArrowDown, ArrowLeft, ArrowUp, Megaphone, Pencil, Search } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { GET } from "@/app/api/marketing/route";
import { LinesChart, RankBars, TrendChart } from "@/components/charts";
import { Delta, Empty, Field, Hint, Load, PageHeader, Panel, Pick, PLATFORM, PlatformTag, Stat, StatStrip, SubNav } from "@/components/kit";
import { useMe } from "@/components/providers";
import { initialRange, RangeFilter } from "@/components/range-filter";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Platform } from "@/domain/attribution";
import { money, num, pct, times, compact } from "@/domain/format";
import { change, deriveMetrics, sumTotals, type AttributionView, type Derived, type Totals } from "@/domain/metrics";
import { useApi, useSend, type Result } from "@/lib/api";
import { cn } from "@/lib/utils";
import { LeadsTable } from "./leads";

type Data = Result<typeof GET>;
type Key = keyof Derived;
const METRIC: Record<Key, { label: string; format: (n: number | null) => string; good: "up" | "down" | "neither" }> = {
  spend: { label: "Spend", format: (n) => money(n, 0), good: "neither" }, impressions: { label: "Impressions", format: compact, good: "up" }, clicks: { label: "Clicks", format: compact, good: "up" },
  ctr: { label: "CTR", format: (n) => pct(n, 2), good: "up" }, cpc: { label: "CPC", format: (n) => money(n), good: "down" }, cpm: { label: "CPM", format: (n) => money(n), good: "down" },
  leads: { label: "Leads", format: num, good: "up" }, registrations: { label: "Registrations", format: num, good: "up" }, conversionRate: { label: "Conversion rate", format: (n) => pct(n, 1), good: "up" }, cpl: { label: "Cost per lead", format: (n) => money(n), good: "down" },
  sales: { label: "Sales", format: num, good: "up" }, revenue: { label: "Revenue", format: (n) => money(n, 0), good: "up" }, cac: { label: "Acquisition cost", format: (n) => money(n, 0), good: "down" }, roas: { label: "ROAS", format: times, good: "up" },
};
const KEYS = ["spend", "impressions", "clicks", "ctr", "cpc", "cpm", "leads", "registrations", "conversionRate", "cpl", "sales", "revenue", "cac", "roas"] as Key[];
const TABLE = ["spend", "clicks", "ctr", "leads", "cpl", "sales", "revenue", "cac", "roas"] as Key[];
const VIEWS = [{ value: "all", label: "Measured + modeled" }, { value: "measured", label: "Measured only" }] as { value: AttributionView; label: string }[];
const metricOptions = KEYS.map((k) => ({ value: k, label: METRIC[k].label }));

export const MarketingNav = () => <SubNav items={[{ href: "/marketing", label: "Performance" }, { href: "/marketing/leads", label: "Lead attribution" }]} />;

const Kpis = ({ now, before, view }: { now: Totals; before: Totals; view: AttributionView }) => {
  const a = deriveMetrics(now, view), b = deriveMetrics(before, view);
  return <StatStrip className="md:grid-cols-4 xl:grid-cols-7">{KEYS.map((k) => <Stat key={k} label={METRIC[k].label} value={METRIC[k].format(a[k])} note={<Delta value={change(a[k], b[k])} goodWhen={METRIC[k].good} />} />)}</StatStrip>;
};

/** Ratios on single days jump around, so each point covers the seven days up to it. */
const rolling = (days: Data["days"], metric: Key, view: AttributionView) => days.map((d, i) => ({ day: d.day, value: deriveMetrics(["ctr", "cpc", "cpm", "conversionRate", "cpl", "cac", "roas"].includes(metric) ? sumTotals(days.slice(Math.max(0, i - 6), i + 1).map((x) => x.totals)) : d.totals, view)[metric] }));

function Attribution({ totals, unattributed }: { totals: Totals; unattributed?: number }) {
  const rows = [
    { key: "measured", label: "Measured", text: "The landing page URL named the campaign (UTM)", leads: totals.leads_measured, revenue: totals.revenue_measured, bar: "bg-brand" },
    { key: "modeled", label: "Modeled", text: "Only the platform is known. The campaign is an estimate", leads: totals.leads_modeled, revenue: totals.revenue_modeled, bar: "bg-[repeating-linear-gradient(135deg,var(--brand)_0_3px,transparent_3px_6px)] ring-1 ring-brand ring-inset" },
    ...(unattributed === undefined ? [] : [{ key: "none", label: "Unattributed", text: "No usable tracking. Counted in no campaign", leads: unattributed, revenue: null, bar: "bg-input" }]),
  ], all = rows.reduce((s, r) => s + r.leads, 0) || 1;
  return <Panel title="How sure are we?" hint="Evidence behind the leads in this period"><div className="mb-4 flex h-3 gap-0.5 overflow-hidden rounded-full">{rows.map((r) => <div key={r.key} className={r.bar} style={{ width: `${(r.leads / all) * 100}%` }} />)}</div>
    <ul className="space-y-3 text-sm">{rows.map((r) => <li key={r.key} className="grid grid-cols-[0.75rem_1fr_auto] gap-x-2.5"><span className={cn("mt-1 size-3 rounded-sm", r.bar)} /><span><span className="font-medium">{r.label}</span><span className="block text-xs text-muted-foreground">{r.text}</span></span><span className="text-right tabular-nums">{num(r.leads)} <span className="text-xs text-muted-foreground">{pct(r.leads / all)}</span>{r.revenue !== null && <span className="block text-xs text-muted-foreground">{money(r.revenue, 0)}</span>}</span></li>)}</ul>
    <p className="mt-4 border-t pt-3 text-xs text-muted-foreground">Ad platforms themselves report {num(totals.platform_conversions)} conversions. They count by their own rules, so we show the number but do not use it.</p></Panel>;
}

function CampaignTable({ data, view }: { data: Data; view: AttributionView }) {
  const [sort, setSort] = useState<{ key: Key; down: boolean }>({ key: "spend", down: true }), [q, setQ] = useState(""), [picked, setPicked] = useState<string[]>([]), [metric, setMetric] = useState<Key>("cpl");
  const rows = data.campaigns.map((c) => ({ ...c, now: deriveMetrics(c.totals, view), was: deriveMetrics(c.previous, view) })).filter((c) => c.name.toLowerCase().includes(q.toLowerCase()) && (c.now.spend > 0 || c.status === "active"))
    .sort((a, b) => { const x = a.now[sort.key], y = b.now[sort.key]; return x === null ? 1 : y === null ? -1 : (x - y) * (sort.down ? -1 : 1); });
  const chosen = data.campaigns.filter((c) => picked.includes(c.id));
  return <Panel title="Campaigns" hint="Tick two or more to compare them" flush action={<div className="relative"><Search className="absolute top-2 left-2.5 size-4 text-muted-foreground" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a campaign" aria-label="Find a campaign" className="w-52 pl-8" /></div>}>
    {chosen.length > 1 && <div className="mx-5 mb-4 rounded-md border p-4"><div className="mb-3 flex items-center justify-between"><h3 className="text-sm font-medium">Comparing {chosen.length} campaigns</h3><div className="flex gap-2"><Pick label="Metric to compare" value={metric} onChange={setMetric} options={metricOptions} /><Button variant="ghost" onClick={() => setPicked([])}>Clear</Button></div></div><RankBars format={METRIC[metric].format} rows={chosen.map((c) => { const a = deriveMetrics(c.totals, view), b = deriveMetrics(c.previous, view), diff = change(a[metric], b[metric]); return { key: c.id, label: c.name, value: a[metric], color: PLATFORM[c.platform].color, note: diff === null ? "" : `${diff > 0 ? "+" : ""}${pct(diff)}` }; }).sort((a, b) => (b.value ?? -1) - (a.value ?? -1))} /></div>}
    {rows.length ? <Table className="border-t"><TableHeader><TableRow><TableHead className="w-10 pl-5"><span className="sr-only">Compare</span></TableHead><TableHead>Campaign</TableHead>{TABLE.map((k) => <TableHead key={k} aria-sort={sort.key === k ? (sort.down ? "descending" : "ascending") : undefined} className="text-right"><button className="inline-flex items-center gap-1 hover:text-foreground" onClick={() => setSort({ key: k, down: sort.key === k ? !sort.down : true })}>{sort.key === k && (sort.down ? <ArrowDown className="size-3" /> : <ArrowUp className="size-3" />)}{METRIC[k].label}</button></TableHead>)}</TableRow></TableHeader>
      <TableBody>{rows.map((c) => <TableRow key={c.id}><TableCell className="pl-5"><input type="checkbox" className="size-4 accent-brand" aria-label={`Compare ${c.name}`} checked={picked.includes(c.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, c.id] : picked.filter((x) => x !== c.id))} /></TableCell>
        <TableCell><Link href={`/marketing/${c.id}`} className="font-medium hover:text-brand hover:underline">{c.name}</Link><span className="flex items-center gap-2 text-xs text-muted-foreground"><PlatformTag platform={c.platform} />{c.status !== "active" && <span className="capitalize">· {c.status}</span>}</span></TableCell>
        {TABLE.map((k) => <TableCell key={k} className="text-right tabular-nums">{METRIC[k].format(c.now[k])}{(k === "cpl" || k === "leads") && <span className="block"><Delta value={change(c.now[k], c.was[k])} goodWhen={METRIC[k].good} /></span>}</TableCell>)}</TableRow>)}</TableBody></Table> : <Empty icon={Megaphone} title="No campaign matches">Try another name, platform or period.</Empty>}
  </Panel>;
}

export function MarketingView() {
  const [range, setRange] = useState(initialRange(30)), [platform, setPlatform] = useState<Platform | "all">("all"), [view, setView] = useState<AttributionView>("all"), [metric, setMetric] = useState<Key>("leads"), [by, setBy] = useState<Key>("cpl");
  const query = useApi<typeof GET>(`/api/marketing?from=${range.from}&to=${range.to}${platform === "all" ? "" : `&platform=${platform}`}`);
  return <><PageHeader title="Marketing" description="Paid and email campaigns, linked to the leads and sales they brought in."><RangeFilter value={range} onChange={setRange} /><Pick label="Platform" value={platform} onChange={setPlatform} options={[{ value: "all", label: "All platforms" }, ...(Object.keys(PLATFORM) as Platform[]).map((p) => ({ value: p, label: PLATFORM[p].label }))]} /><Pick label="Attribution" value={view} onChange={setView} options={VIEWS} /></PageHeader><MarketingNav />
    <Load query={query} height={620}>{(d) => <div className="space-y-5"><Kpis now={d.totals} before={d.previousTotals} view={view} />
      <div className="grid gap-5 xl:grid-cols-3"><Panel title="Daily trend" hint="Rates and costs use a seven-day window" className="xl:col-span-2" action={<Pick label="Metric" value={metric} onChange={setMetric} options={metricOptions} />}><TrendChart data={rolling(d.days, metric, view)} name={METRIC[metric].label} format={METRIC[metric].format} height={270} /></Panel><Attribution totals={d.totals} unattributed={platform === "all" ? d.unattributedLeads : undefined} /></div>
      {platform === "all" && <PlatformComparison data={d} view={view} by={by} setBy={setBy} />}<CampaignTable data={d} view={view} /></div>}</Load></>;
}

function PlatformComparison({ data, view, by, setBy }: { data: Data; view: AttributionView; by: Key; setBy: (k: Key) => void }) {
  const rows = (Object.keys(PLATFORM) as Platform[]).map((p) => ({ p, m: deriveMetrics(sumTotals(data.campaigns.filter((c) => c.platform === p).map((c) => c.totals)), view) }));
  return <Panel title="Platforms side by side" action={<Pick label="Metric for the bars" value={by} onChange={setBy} options={metricOptions} />}><div className="grid gap-8 lg:grid-cols-[1fr_1.6fr]"><RankBars format={METRIC[by].format} rows={rows.map(({ p, m }) => ({ key: p, label: PLATFORM[p].label, value: m[by], color: PLATFORM[p].color }))} />
    <Table><TableHeader><TableRow><TableHead>Platform</TableHead>{(["spend", "leads", "cpl", "sales", "roas"] as Key[]).map((k) => <TableHead key={k} className="text-right">{METRIC[k].label}</TableHead>)}</TableRow></TableHeader><TableBody>{rows.map(({ p, m }) => <TableRow key={p}><TableCell><PlatformTag platform={p} /></TableCell>{(["spend", "leads", "cpl", "sales", "roas"] as Key[]).map((k) => <TableCell key={k} className="text-right tabular-nums">{METRIC[k].format(m[k])}</TableCell>)}</TableRow>)}</TableBody></Table></div></Panel>;
}

function BudgetDialog({ id, budget }: { id: string; budget: number }) {
  const [open, setOpen] = useState(false), [value, setValue] = useState(String(budget)), amount = Number(value), ok = value.trim() !== "" && amount >= 0;
  const save = useSend<unknown>(() => ({ url: `/api/campaigns/${id}`, method: "PATCH", body: { daily_budget: amount } }), { refresh: ["marketing"], success: "Planned budget saved", onSuccess: () => setOpen(false) });
  return <Dialog open={open} onOpenChange={setOpen}><DialogTrigger asChild><Button variant="outline"><Pencil />Planned budget</Button></DialogTrigger><DialogContent><DialogHeader><DialogTitle>Planned daily budget</DialogTitle><DialogDescription>Budget alerts compare spending with this number. It does not change the budget in the ad platform.</DialogDescription></DialogHeader><form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (ok) save.mutate(); }}><Field label="US dollars per day"><Input type="number" min={0} step="0.01" value={value} onChange={(e) => setValue(e.target.value)} /></Field><Button type="submit" disabled={!ok || save.isPending}>Save budget</Button></form></DialogContent></Dialog>;
}

export function CampaignView({ id }: { id: string }) {
  const me = useMe(), [range, setRange] = useState(initialRange(30)), [view, setView] = useState<AttributionView>("all");
  const query = useApi<typeof GET>(`/api/marketing?from=${range.from}&to=${range.to}&campaign=${id}`), c = query.data?.campaigns[0];
  const lines = useMemo(() => query.data?.days.map((d) => ({ day: d.day, spend: d.totals.spend, budget: c?.daily_budget })) ?? [], [query.data, c]);
  return <><Link href="/marketing" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" />Marketing</Link>
    <PageHeader title={c?.name ?? "Campaign"} description={c && <span className="flex flex-wrap items-center gap-x-3 gap-y-1"><PlatformTag platform={c.platform} /><Badge variant="outline" className="capitalize">{c.status}</Badge><span>{c.objective}</span><span className="inline-flex items-center gap-1">utm_campaign=<code className="font-mono text-xs">{c.utm_campaign}</code><Hint text="A lead is measured when its landing page URL carries exactly this value." /></span></span>}><RangeFilter value={range} onChange={setRange} /><Pick label="Attribution" value={view} onChange={setView} options={VIEWS} />{c && me.can("marketing.write") && <BudgetDialog key={c.daily_budget} id={id} budget={c.daily_budget} />}</PageHeader>
    <Load query={query} height={560}>{(d) => d.campaigns.length ? <div className="space-y-5"><Kpis now={d.totals} before={d.previousTotals} view={view} /><div className="grid gap-5 xl:grid-cols-3"><Panel title="Spend against plan" className="xl:col-span-2"><LinesChart data={lines} format={(n) => money(n, 0)} series={[{ key: "spend", label: "Daily spend", color: "var(--brand)" }, { key: "budget", label: "Planned budget", color: "var(--muted-foreground)" }]} /></Panel><Attribution totals={d.totals} />
      <Panel title="Cost per lead" hint="Seven-day window"><TrendChart data={rolling(d.days, "cpl", view)} name="Cost per lead" format={(n) => money(n, 0)} height={190} /></Panel><Panel title="Click-through rate" hint="Seven-day window"><TrendChart data={rolling(d.days, "ctr", view)} name="CTR" format={(n) => pct(n, 1)} height={190} /></Panel><Panel title="Leads per day"><TrendChart data={rolling(d.days, "leads", view)} name="Leads" format={num} height={190} /></Panel></div>
      <Panel title="Leads from this campaign" flush><LeadsTable campaign={id} /></Panel></div> : <Empty icon={Megaphone} title="This campaign does not exist" />}</Load></>;
}
