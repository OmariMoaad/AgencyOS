"use client";
import { format, formatDistanceToNow } from "date-fns";
import { CircleCheck, CircleX, ExternalLink, FlaskConical, PlugZap, RefreshCw, Unplug } from "lucide-react";
import { useState } from "react";
import type { GET } from "@/app/api/integrations/route";
import type { POST } from "@/app/api/integrations/[key]/route";
import { Load, PageHeader, Panel } from "@/components/kit";
import { useMe } from "@/components/providers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { num } from "@/domain/format";
import { useApi, useSend, type Result } from "@/lib/api";
import { cn } from "@/lib/utils";

type Item = Result<typeof GET>[number];
const STATUS = { demo: ["Demo", "border-dashed text-warn", FlaskConical], connected: ["Connected", "border-brand/40 bg-brand-soft text-brand", PlugZap], disconnected: ["Disconnected", "text-muted-foreground", Unplug] } as const;
const StatusTag = ({ status }: { status: Item["status"] }) => { const [label, style, Icon] = STATUS[status]; return <Badge variant="outline" className={style}><Icon />{label}</Badge>; };

function Row({ i, manage, onOpen }: { i: Item; manage: boolean; onOpen: () => void }) {
  const sync = useSend<typeof POST>(() => ({ url: `/api/integrations/${i.key}` }), { refresh: ["integrations", "marketing", "overview", "leads", "calls", "documents"], success: (r) => `${i.name}: ${num(r.records)} records${r.mode === "demo" ? " (simulated)" : ""}` });
  const toggle = useSend<unknown, boolean>((enabled) => ({ url: `/api/integrations/${i.key}`, method: "PATCH", body: { enabled } }), { refresh: ["integrations"] }), off = !i.enabled;
  return <li className="grid items-center gap-x-5 gap-y-2 px-5 py-4 text-sm md:grid-cols-[1fr_8rem_9rem_auto]"><div><button onClick={onOpen} className="font-medium hover:text-brand hover:underline">{i.name}</button><p className="text-xs text-muted-foreground">{i.description}</p></div><StatusTag status={i.status} /><span className="text-xs text-muted-foreground">{i.last_synced_at ? `Synced ${formatDistanceToNow(new Date(i.last_synced_at), { addSuffix: true })}` : "Never synced"}</span>
    <div className="flex items-center gap-3">{manage && <Button size="sm" variant="outline" className="w-28" disabled={off || sync.isPending} onClick={() => sync.mutate()}><RefreshCw className={cn(sync.isPending && "animate-spin")} />{i.credentialsFound ? "Sync" : "Demo sync"}</Button>}<Button size="sm" variant="ghost" onClick={onOpen}>History</Button>{manage && <Switch checked={!off} disabled={toggle.isPending} onCheckedChange={(v) => toggle.mutate(v)} aria-label={`${i.name} on or off`} />}</div></li>;
}

export function IntegrationsView() {
  const me = useMe(), query = useApi<typeof GET>("/api/integrations"), [open, setOpen] = useState<string | null>(null), item = query.data?.find((i) => i.key === open);
  return <><PageHeader title="Integrations" description="Demo means the data is simulated. An integration is only called connected after a real call to the provider succeeds." />
    <Load query={query} height={560}>{(all) => <div className="space-y-5">{[...new Set(all.map((i) => i.category))].map((c) => <Panel key={c} title={c} flush><ul className="divide-y border-t">{all.filter((i) => i.category === c).map((i) => <Row key={i.key} i={i} manage={me.can("integrations.manage")} onOpen={() => setOpen(i.key)} />)}</ul></Panel>)}</div>}</Load>
    <Sheet open={!!item} onOpenChange={(o) => !o && setOpen(null)}>{item && <SheetContent className="w-full overflow-y-auto sm:max-w-md"><SheetHeader><SheetTitle>{item.name}</SheetTitle><SheetDescription>{item.description}</SheetDescription></SheetHeader><div className="space-y-6 px-4 pb-6 text-sm"><StatusTag status={item.status} /><dl className="space-y-3"><div><dt className="text-xs text-muted-foreground">Brings in</dt><dd>{item.provides}</dd></div><div><dt className="text-xs text-muted-foreground">Needed for a real connection</dt><dd>{item.requires}</dd></div><div><dt className="text-xs text-muted-foreground">Real adapter</dt><dd>{item.hasLiveAdapter ? (item.credentialsFound ? "Built, credentials found. The next sync is real." : "Built. It starts working once the credentials are set on the server.") : "Not built yet. The demo adapter returns the same shape of data, so it can be swapped without touching the rest of the app."}</dd></div></dl><a href={item.docsUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand hover:underline"><ExternalLink className="size-3.5" />Provider documentation</a>
      <div><h3 className="mb-2 font-medium">Sync history</h3>{item.logs.length ? <ul className="divide-y rounded-md border">{item.logs.slice(0, 20).map((l) => <li key={l.id} className="flex gap-2.5 px-3 py-2.5 text-xs">{l.status === "success" ? <CircleCheck className="size-4 shrink-0 text-good" /> : <CircleX className="size-4 shrink-0 text-destructive" />}<div><p className="text-sm">{l.status === "success" ? `${num(l.records)} records` : "Failed"} <span className="text-muted-foreground">· {l.mode === "demo" ? "simulated" : "live"}</span></p><p className="text-muted-foreground">{l.detail}</p><p className="text-muted-foreground">{format(new Date(l.started_at), "d MMM, HH:mm")} · {l.by?.full_name ?? "Nightly job"}</p></div></li>)}</ul> : <p className="text-muted-foreground">No syncs yet.</p>}</div></div></SheetContent>}</Sheet></>;
}
