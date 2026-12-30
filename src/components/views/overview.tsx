"use client";
import { format, formatDistanceToNow, isPast } from "date-fns";
import { ArrowRight, BookOpen, CheckCheck, CircleCheck } from "lucide-react";
import Link from "next/link";
import type { GET } from "@/app/api/overview/route";
import { RankBars, TrendChart } from "@/components/charts";
import { Delta, Empty, Load, PageHeader, Panel, PLATFORM, SeverityTag, Stat, StatStrip } from "@/components/kit";
import { useMe } from "@/components/providers";
import { Button } from "@/components/ui/button";
import type { Platform } from "@/domain/attribution";
import { money, num, pct, shortDay, times } from "@/domain/format";
import { change, deriveMetrics, sumTotals } from "@/domain/metrics";
import { STAGE } from "@/domain/pipeline";
import { useApi } from "@/lib/api";

const more = (href: string, label: string) => <Link href={href} className="inline-flex items-center gap-1 text-xs text-brand hover:underline">{label}<ArrowRight className="size-3" /></Link>;

export function OverviewView() {
  const me = useMe(), query = useApi<typeof GET>("/api/overview"), hour = new Date().getHours();
  return <>
    <PageHeader title={`Good ${hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening"}, ${me.name.split(" ")[0]}`} description={me.can("sales.read") || me.can("marketing.read") ? "The last 30 complete days, compared with the 30 before." : "Your procedures and answers are one question away."} />
    <Load query={query} height={520}>{(d) => {
      const m = d.marketing && deriveMetrics(d.marketing.totals), p = d.marketing && deriveMetrics(d.marketing.previous);
      const revenue = d.revenue?.filter((r) => r.current) ?? [], sum = (rows: typeof revenue, k: "revenue" | "leads") => rows.reduce((s, r) => s + r[k], 0), before = d.revenue?.filter((r) => !r.current) ?? [];
      const total = sum(revenue, "revenue"), leads = sum(revenue, "leads"), goal = d.org.monthly_revenue_target;
      return <div className="space-y-5">
        {m && p && <StatStrip>
          <Stat label="Revenue won" value={money(total)} note={<Delta value={change(total, sum(before, "revenue"))} />} />
          <Stat label="New leads" value={num(leads)} note={<Delta value={change(leads, sum(before, "leads"))} />} />
          <Stat label="Ad spend" value={money(m.spend)} note={<Delta value={change(m.spend, p.spend)} goodWhen="neither" />} />
          <Stat label="Cost per lead" value={money(m.cpl)} note={<><Delta value={change(m.cpl, p.cpl)} goodWhen="down" /> · target {money(d.org.target_cpl)}</>} help="Spend divided by leads that can be linked to a campaign, modeled leads included." />
          <Stat label="ROAS" value={times(m.roas)} note={<><Delta value={change(m.roas, p.roas)} /> · target {times(d.org.target_roas)}</>} help="Attributed revenue divided by spend, modeled sales included." />
          <Stat label="Open pipeline" value={d.sales ? money(d.sales.summary.open_value) : "–"} note={d.sales ? `${d.sales.summary.open_deals} deals` : "Not in your role"} />
        </StatStrip>}
        {!m && d.sales && <StatStrip className="xl:grid-cols-4">
          <Stat label="Revenue won" value={money(d.sales.summary.revenue)} note="Your deals" /><Stat label="Deals won" value={d.sales.summary.won} note={`${d.sales.summary.lost} lost`} /><Stat label="Win rate" value={pct(d.sales.summary.win_rate)} note="Won ÷ closed" /><Stat label="Open pipeline" value={money(d.sales.summary.open_value)} note={`${d.sales.summary.open_deals} deals`} />
        </StatStrip>}
        <div className="grid gap-5 xl:grid-cols-3">
          {d.revenue && <Panel title="Revenue won" hint="Seven-day average of closed deals" className="xl:col-span-2" action={d.monthRevenue !== null && goal > 0 && <div className="w-52 text-xs"><div className="mb-1 flex justify-between"><span className="text-muted-foreground">This month</span><span className="tabular-nums">{money(d.monthRevenue)} of {money(goal)}</span></div><div className="h-1.5 rounded-full bg-muted" role="progressbar" aria-label="Monthly revenue target" aria-valuenow={Math.round((d.monthRevenue / goal) * 100)} aria-valuemin={0} aria-valuemax={100}><div className="h-full rounded-full bg-brand" style={{ width: `${Math.min(100, (d.monthRevenue / goal) * 100)}%` }} /></div></div>}>
            <TrendChart height={390} name="Daily average" format={(n) => money(n, 0)} data={d.revenue.map((r, i, a) => ({ day: r.day, value: sum(a.slice(Math.max(0, i - 6), i + 1), "revenue") / Math.min(7, i + 1) })).slice(-revenue.length)} />
          </Panel>}
          {d.alerts && <Panel title="Needs attention" action={more("/intelligence", `All ${d.alerts.length}`)} flush>{d.alerts.length ? <ul className="divide-y border-t">{d.alerts.slice(0, 4).map((a) => <li key={a.id}><Link href={a.link ?? "/intelligence"} className="block px-5 py-3 hover:bg-muted"><SeverityTag severity={a.severity} /><span className="mt-1.5 block text-sm font-medium">{a.title}</span><span className="line-clamp-2 text-xs text-muted-foreground">{a.message}</span></Link></li>)}</ul> : <Empty icon={CircleCheck} title="Nothing needs attention" />}</Panel>}
          {d.marketing && <Panel title="Attributed revenue by platform" hint="Next to what each platform cost" action={more("/marketing", "Marketing")}><RankBars format={(n) => money(n, 0)} rows={(["meta", "google", "tiktok", "email"] as Platform[]).map((k) => { const x = deriveMetrics(sumTotals(d.marketing!.campaigns.filter((c) => c.platform === k).map((c) => c.totals))); return { key: k, label: PLATFORM[k].label, value: x.revenue, color: PLATFORM[k].color, note: `${money(x.spend, 0)} spent` }; }).sort((a, b) => b.value - a.value)} /></Panel>}
          {d.sales && <Panel title="Where deals stop" hint="Deals created in the last 90 days that reached each stage" action={more("/sales/performance", "Performance")}><RankBars format={(n) => num(n)} rows={d.sales.steps.map((s) => ({ key: s.stage, label: STAGE[s.stage].label, value: s.reached, note: s.conversion === null ? undefined : `${pct(s.conversion)} continued` }))} /></Panel>}
          {d.followUps && <Panel title="Follow-ups" action={more("/sales", "Pipeline")} flush>{d.followUps.length ? <ul className="divide-y border-t">{d.followUps.slice(0, 5).map((f) => <li key={f.id}><Link href={`/sales/deals/${f.deal.id}`} className="block px-5 py-2.5 text-sm hover:bg-muted"><span className="flex justify-between gap-3"><span className="truncate font-medium">{f.body}</span><span className={`shrink-0 text-xs ${isPast(new Date(f.due_at!)) ? "text-destructive" : "text-muted-foreground"}`}>{formatDistanceToNow(new Date(f.due_at!), { addSuffix: true })}</span></span><span className="block truncate text-xs text-muted-foreground">{f.deal.title}{f.deal.owner && ` · ${f.deal.owner.full_name}`}</span></Link></li>)}</ul> : <Empty icon={CheckCheck} title="No open follow-ups" />}</Panel>}
          {d.tasks && <Panel title="Client work" hint="From ClickUp (demo data)" flush className="xl:col-span-2"><ul className="divide-y border-t text-sm">{d.tasks.map((t) => { const late = t.due_date && t.due_date < new Date().toISOString().slice(0, 10); return <li key={t.id} className="grid grid-cols-[1fr_auto] gap-x-4 px-5 py-2.5 sm:grid-cols-[2fr_1fr_1fr_6rem]"><span className="font-medium">{t.title}</span><span className="hidden text-muted-foreground sm:block">{t.client}</span><span className="hidden text-muted-foreground sm:block">{t.assignee}</span><span className={`text-right text-xs leading-5 ${late ? "text-destructive" : "text-muted-foreground"}`}>{t.due_date && `${late ? "Late, " : ""}${shortDay(t.due_date)}`}</span></li>; })}</ul></Panel>}
          <Panel title="Latest procedures" action={more("/knowledge/documents", "Documents")} flush className={d.tasks || !d.revenue ? "" : "xl:col-span-2"}><ul className="divide-y border-t text-sm">{d.documents.map((x) => <li key={x.id} className="flex items-center gap-3 px-5 py-2.5"><BookOpen className="size-4 text-muted-foreground" /><span className="min-w-0 flex-1 truncate">{x.title}</span><span className="text-xs text-muted-foreground">{format(new Date(x.created_at), "d MMM")}</span></li>)}</ul></Panel>
          {!m && !d.sales && <Panel title="Ask the knowledge assistant" hint="Answers come from company documents, with the source shown." className="xl:col-span-2"><div className="flex flex-col items-start gap-2">{["How do we onboard a new client?", "What is our procedure when a client requests a campaign modification?", "Where can I find the client reporting procedure?"].map((q) => <Button key={q} asChild variant="outline" className="h-auto py-2 whitespace-normal"><Link href={`/knowledge?q=${encodeURIComponent(q)}`}>{q}</Link></Button>)}</div></Panel>}
        </div>
      </div>;
    }}</Load>
  </>;
}
