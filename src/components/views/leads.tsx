"use client";
import { format } from "date-fns";
import { ChevronLeft, ChevronRight, Search, UserSearch } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { GET } from "@/app/api/leads/route";
import { AttributionTag, Empty, Load, PageHeader, Panel, Pick, PLATFORM } from "@/components/kit";
import { useMe } from "@/components/providers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { AttributionStatus } from "@/domain/attribution";
import { num } from "@/domain/format";
import { useApi } from "@/lib/api";
import { MarketingNav } from "./marketing";

export function LeadsTable({ campaign }: { campaign?: string }) {
  const me = useMe(), [q, setQ] = useState(""), [status, setStatus] = useState<AttributionStatus | "all">("all"), [page, setPage] = useState(0);
  const params = new URLSearchParams({ page: String(page), ...(campaign && { campaign }), ...(status !== "all" && { attribution: status }), ...(q.trim() && { q: q.trim() }) });
  const query = useApi<typeof GET>(`/api/leads?${params}`);
  return <><div className="flex flex-wrap gap-2 px-5 pb-3"><div className="relative"><Search className="absolute top-2 left-2.5 size-4 text-muted-foreground" /><Input value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} placeholder="Search by name" aria-label="Search leads by name" className="w-56 pl-8" /></div>
    <Pick label="Attribution" value={status} onChange={(v) => { setStatus(v); setPage(0); }} options={[{ value: "all", label: "Any attribution" }, { value: "measured", label: "Measured" }, { value: "modeled", label: "Modeled" }, { value: "unattributed", label: "Unattributed" }]} /></div>
    <Load query={query} height={420}>{(d) => d.rows.length ? <><Table className="border-t"><TableHeader><TableRow><TableHead className="pl-5">Lead</TableHead><TableHead>Received</TableHead>{!campaign && <TableHead>Campaign</TableHead>}<TableHead>Attribution</TableHead><TableHead className="pr-5">Evidence</TableHead></TableRow></TableHeader><TableBody>{d.rows.map((l) => <TableRow key={l.id}><TableCell className="pl-5"><span className="font-medium">{l.contact.full_name}</span><span className="block text-xs text-muted-foreground">{l.contact.company}</span></TableCell><TableCell className="whitespace-nowrap text-muted-foreground">{format(new Date(l.created_at), "d MMM, HH:mm")}</TableCell>
      {!campaign && <TableCell>{l.campaign ? <>{me.can("marketing.read") ? <Link href={`/marketing/${l.campaign.id}`} className="hover:text-brand hover:underline">{l.campaign.name}</Link> : l.campaign.name}<span className="block text-xs text-muted-foreground">{PLATFORM[l.campaign.platform].label}</span></> : <span className="text-muted-foreground">None</span>}</TableCell>}
      <TableCell><AttributionTag status={l.attribution} confidence={l.attribution_confidence} /></TableCell><TableCell className="max-w-md pr-5 text-xs whitespace-normal text-muted-foreground">{l.attribution_reason}</TableCell></TableRow>)}</TableBody></Table>
      <div className="flex items-center justify-between border-t px-5 py-2.5 text-xs text-muted-foreground"><span>{num(page * d.pageSize + 1)} to {num(page * d.pageSize + d.rows.length)} of {num(d.total)}</span><span className="flex gap-1"><Button variant="outline" size="icon-sm" aria-label="Previous page" disabled={!page} onClick={() => setPage(page - 1)}><ChevronLeft /></Button><Button variant="outline" size="icon-sm" aria-label="Next page" disabled={(page + 1) * d.pageSize >= d.total} onClick={() => setPage(page + 1)}><ChevronRight /></Button></span></div></> : <Empty icon={UserSearch} title="No leads match">Change the search or the attribution filter.</Empty>}</Load></>;
}

export const LeadsView = () => <><PageHeader title="Marketing" description="Every lead, the campaign it is linked to, and the evidence for that link." /><MarketingNav />
  <div className="mb-5 grid gap-x-8 gap-y-3 text-sm md:grid-cols-3">{([["measured", "The landing page URL carried a utm_campaign that matches one of our campaigns."], ["modeled", "A click ID, a UTM source or the lead's own answer names the platform. The campaign is the one with the most clicks there that week. The percentage is its share of those clicks, halved for a lead's own answer."], ["unattributed", "Nothing identifies a platform. We leave it open instead of guessing."]] as const).map(([k, t]) => <div key={k}><AttributionTag status={k} /><p className="mt-1.5 text-muted-foreground">{t}</p></div>)}</div>
  <Panel title="Leads" flush><LeadsTable /></Panel></>;
