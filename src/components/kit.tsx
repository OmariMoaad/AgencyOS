"use client";
/** Building blocks shared by every module. */
import type { UseQueryResult } from "@tanstack/react-query";
import { AlertTriangle, ArrowDownRight, ArrowUpRight, CircleAlert, FlaskConical, Info, Lock, RefreshCw, Sparkles, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { PLATFORM_NAME, type AttributionStatus, type Platform } from "@/domain/attribution";
import { pct } from "@/domain/format";
import type { Severity } from "@/domain/rules";
import { cn } from "@/lib/utils";

export const PageHeader = ({ title, description, children }: { title: string; description?: React.ReactNode; children?: React.ReactNode }) => (
  <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
    <div className="min-w-0"><h1 className="text-2xl font-semibold tracking-tight text-balance">{title}</h1>{description && <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{description}</p>}</div>
    {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
  </header>
);

export const Panel = ({ title, hint, action, children, className, flush }: { title?: string; hint?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode; className?: string; flush?: boolean }) => (
  <section className={cn("min-w-0 rounded-lg border bg-card", className)}>
    {title && <div className="flex flex-wrap items-start justify-between gap-2 px-5 pt-4"><div><h2 className="font-medium">{title}</h2>{hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}</div>{action}</div>}
    <div className={flush ? "pt-3" : "px-5 pt-3 pb-5"}>{children}</div>
  </section>
);

/** `goodWhen` says which direction is good, so a rising cost is not shown in green. */
export function Delta({ value, goodWhen = "up", suffix }: { value: number | null; goodWhen?: "up" | "down" | "neither"; suffix?: string }) {
  if (value === null) return <span className="text-xs text-muted-foreground">No earlier data</span>;
  const up = value >= 0, flat = Math.abs(value) < 0.005, good = goodWhen === "neither" || flat ? null : up === (goodWhen === "up"), Icon = up ? ArrowUpRight : ArrowDownRight;
  return <span className={cn("inline-flex items-center gap-0.5 text-xs tabular-nums", good === null ? "text-muted-foreground" : good ? "text-good" : "text-destructive")}>{!flat && <Icon className="size-3.5" aria-label={up ? "up" : "down"} />}{pct(Math.abs(value))}{suffix && <span className="ml-1 text-muted-foreground">{suffix}</span>}</span>;
}

/** One strip of figures instead of a wall of separate cards. */
export const StatStrip = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <dl className={cn("grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border md:grid-cols-3 xl:grid-cols-6", className)}>{children}</dl>
);
export const Stat = ({ label, value, note, help }: { label: string; value: React.ReactNode; note?: React.ReactNode; help?: string }) => (
  <div className="bg-card px-4 py-3.5">
    <dt className="flex items-center gap-1 text-xs text-muted-foreground">{label}{help && <Hint text={help} />}</dt>
    <dd className="mt-1 text-xl font-semibold tracking-tight">{value}</dd>{note && <dd className="mt-0.5 min-h-4 text-xs text-muted-foreground">{note}</dd>}
  </div>
);
export const Hint = ({ text }: { text: string }) => <Tooltip><TooltipTrigger aria-label={text} className="text-muted-foreground"><Info className="size-3" /></TooltipTrigger><TooltipContent className="max-w-64">{text}</TooltipContent></Tooltip>;

export const Empty = ({ icon: Icon, title, children, action }: { icon: LucideIcon; title: string; children?: React.ReactNode; action?: React.ReactNode }) => (
  <div className="flex flex-col items-center px-6 py-12 text-center"><Icon className="mb-3 size-6 text-muted-foreground" strokeWidth={1.5} /><p className="font-medium">{title}</p>{children && <p className="mt-1 max-w-sm text-sm text-muted-foreground">{children}</p>}{action && <div className="mt-4">{action}</div>}</div>
);
export const NoAccess = () => <Empty icon={Lock} title="Your role does not include this area">Ask an administrator if you need it for your work.</Empty>;

/** Loading, error and data states for one query. */
export function Load<T>({ query, children, height = 240 }: { query: UseQueryResult<T>; children: (data: T) => React.ReactNode; height?: number }) {
  if (query.data !== undefined) return <>{children(query.data)}</>;
  if (query.isError) return <Empty icon={AlertTriangle} title="This could not be loaded" action={<Button variant="outline" onClick={() => query.refetch()}><RefreshCw />Try again</Button>}>{query.error.message}</Empty>;
  return <div role="status" aria-label="Loading" className="space-y-3"><Skeleton className="w-full" style={{ height: height * 0.35 }} /><Skeleton className="w-full" style={{ height: height * 0.65 }} /></div>;
}

export const PLATFORM: Record<Platform, { label: string; color: string }> = {
  meta: { label: PLATFORM_NAME.meta, color: "var(--chart-1)" }, google: { label: PLATFORM_NAME.google, color: "var(--chart-2)" },
  tiktok: { label: PLATFORM_NAME.tiktok, color: "var(--chart-3)" }, email: { label: PLATFORM_NAME.email, color: "var(--chart-4)" },
};
export const PlatformTag = ({ platform }: { platform: Platform }) => <span className="inline-flex items-center gap-1.5 whitespace-nowrap"><span className="size-2 rounded-full" style={{ background: PLATFORM[platform].color }} />{PLATFORM[platform].label}</span>;

const ATTRIBUTION = {
  measured: ["Measured", "border-brand/30 bg-brand-soft text-brand"], modeled: ["Modeled", "border-dashed border-warn/40 bg-transparent text-warn"], unattributed: ["Unattributed", "bg-muted text-muted-foreground"],
} as const;
export function AttributionTag({ status, confidence }: { status: AttributionStatus; confidence?: number }) {
  const [label, style] = ATTRIBUTION[status];
  return <Badge variant="outline" className={style}>{label}{status === "modeled" && confidence !== undefined && ` ${pct(confidence)}`}</Badge>;
}

const SEVERITY: Record<Severity, [string, string, LucideIcon]> = { critical: ["Critical", "bg-destructive/10 text-destructive", CircleAlert], warning: ["Warning", "bg-amber-100 text-warn", AlertTriangle], info: ["Info", "bg-blue-50 text-info", Info] };
export function SeverityTag({ severity }: { severity: string }) {
  const [label, style, Icon] = SEVERITY[severity as Severity];
  return <Badge className={style}><Icon />{label}</Badge>;
}

const MODE = {
  claude: ["Written by Claude", "AI-generated. Check important points before you act on them.", Sparkles],
  demo: ["Demo mode", "Claude is not configured. This text comes from fixed rules and templates, not from an AI model.", FlaskConical],
  sample: ["Sample analysis", "Prepared in advance for the demo to show what a full review looks like. Not a live AI result.", FlaskConical],
} as const;
export function ModeTag({ mode }: { mode: string }) {
  const [label, text, Icon] = MODE[mode as keyof typeof MODE];
  return <Tooltip><TooltipTrigger asChild><Badge variant="outline" tabIndex={0} className="text-muted-foreground"><Icon />{label}</Badge></TooltipTrigger><TooltipContent className="max-w-64">{text}</TooltipContent></Tooltip>;
}

export function Pick<T extends string>({ value, onChange, options, label, className, disabled }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; label: string; className?: string; disabled?: boolean }) {
  return <Select value={value} onValueChange={(v) => onChange(v as T)} disabled={disabled}><SelectTrigger aria-label={label} className={cn("bg-card", className)}><SelectValue /></SelectTrigger><SelectContent>{options.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent></Select>;
}

export function SubNav({ items }: { items: { href: string; label: string }[] }) {
  const path = usePathname();
  return <nav aria-label="Section" className="mb-6 flex gap-5 border-b">{items.map((i) => <Link prefetch={false} key={i.href} href={i.href} aria-current={path === i.href ? "page" : undefined} className="-mb-px border-b-2 border-transparent pb-2.5 text-sm text-muted-foreground hover:text-foreground aria-[current=page]:border-brand aria-[current=page]:font-medium aria-[current=page]:text-foreground">{i.label}</Link>)}</nav>;
}

export const Field = ({ label, error, hint, children, className }: { label: string; error?: string; hint?: string; children: React.ReactNode; className?: string }) => (
  <label className={cn("block space-y-1.5 text-sm", className)}><span className="font-medium">{label}</span>{children}{error ? <span role="alert" className="block text-xs text-destructive">{error}</span> : hint && <span className="block text-xs text-muted-foreground">{hint}</span>}</label>
);

/** **bold**, paragraphs, lists and [1] citations. Text only, so nothing from a document can inject HTML. */
export function RichText({ text, onCite }: { text: string; onCite?: (n: number) => void }) {
  const inline = (s: string) => s.split(/(\*\*[^*]+\*\*|\[\d+\])/g).map((part, i) => {
    if (part.startsWith("**") && part.length > 4) return <strong key={i} className="font-semibold">{part.slice(2, -2)}</strong>;
    const n = /^\[(\d+)\]$/.exec(part)?.[1];
    return n && onCite ? <button key={i} type="button" onClick={() => onCite(Number(n))} aria-label={`Show source ${n}`} className="mx-0.5 inline-flex h-4.5 min-w-4.5 items-center justify-center rounded bg-brand-soft px-1 align-text-top text-[11px] font-medium text-brand hover:bg-brand hover:text-white">{n}</button> : part;
  });
  return <div className="space-y-2.5 leading-relaxed">{text.split(/\n{2,}/).map((block, i) => {
    const lines = block.split("\n");
    return <div key={i} className="space-y-1">{lines.map((line, j) => {
      const m = /^\s*(\d+\.|[-•*])\s+(.*)$/.exec(line);
      return m ? <div key={j} className="flex gap-2.5"><span className="w-4 shrink-0 text-right text-muted-foreground tabular-nums">{/\d/.test(m[1]!) ? m[1] : "•"}</span><span>{inline(m[2]!)}</span></div> : <p key={j}>{inline(line.replace(/^#+\s*/, ""))}</p>;
    })}</div>;
  })}</div>;
}
export const Initials = ({ name, className }: { name: string; className?: string }) => <span aria-hidden className={cn("inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-secondary text-[10px] font-semibold text-secondary-foreground", className)}>{name.split(" ").map((p) => p[0]).slice(0, 2).join("")}</span>;
