"use client";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { shortDay } from "@/domain/format";

const axis = { tick: { fontSize: 11, fill: "var(--muted-foreground)" }, tickLine: false, axisLine: false } as const;
type Row = Record<string, string | number | null | undefined>;
type Fmt = (n: number | null) => string;

function Tip({ active, payload, label, format, day }: { active?: boolean; payload?: readonly { name?: unknown; value?: unknown; color?: string; dataKey?: unknown }[]; label?: unknown; format: Fmt; day?: boolean }) {
  if (!active || !payload?.length) return null;
  return <div className="rounded-md border bg-popover px-3 py-2 text-xs shadow-md"><p className="mb-1 font-medium">{day ? shortDay(String(label)) : String(label)}</p>{payload.map((p) => <p key={String(p.dataKey)} className="flex items-center gap-2"><span className="size-2 rounded-full" style={{ background: p.color }} /><span className="text-muted-foreground">{String(p.name)}</span><span className="ml-auto pl-4 font-medium tabular-nums">{format(p.value == null ? null : Number(p.value))}</span></p>)}</div>;
}

/** One measure over time. */
export const TrendChart = ({ data, name, format, height = 240, color = "var(--brand)" }: { data: { day: string; value: number | null }[]; name: string; format: Fmt; height?: number; color?: string }) => (
  <ResponsiveContainer width="100%" height={height}>
    <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} accessibilityLayer>
      <CartesianGrid vertical={false} stroke="var(--border)" />
      <XAxis dataKey="day" {...axis} tickFormatter={shortDay} minTickGap={40} /><YAxis {...axis} width={56} allowDecimals={data.some((d) => !Number.isInteger(d.value ?? 0))} tickFormatter={(v: number) => format(v)} />
      <Tooltip content={(p) => <Tip {...p} format={format} day />} cursor={{ stroke: "var(--input)" }} />
      <Area dataKey="value" name={name} stroke={color} strokeWidth={2} fill={color} fillOpacity={0.08} connectNulls isAnimationActive={false} activeDot={{ r: 4, stroke: "var(--card)", strokeWidth: 2 }} />
    </AreaChart>
  </ResponsiveContainer>
);

export const Legend = ({ items }: { items: { label: string; color: string }[] }) => <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">{items.map((i) => <li key={i.label} className="flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: i.color }} />{i.label}</li>)}</ul>;

export const LinesChart = ({ data, series, format, height = 240 }: { data: Row[]; series: { key: string; label: string; color: string }[]; format: Fmt; height?: number }) => (
  <><Legend items={series} /><ResponsiveContainer width="100%" height={height}>
    <LineChart data={data} margin={{ top: 12, right: 8, left: 0, bottom: 0 }} accessibilityLayer>
      <CartesianGrid vertical={false} stroke="var(--border)" />
      <XAxis dataKey="day" {...axis} tickFormatter={shortDay} minTickGap={40} /><YAxis {...axis} width={56} tickFormatter={(v: number) => format(v)} />
      <Tooltip content={(p) => <Tip {...p} format={format} day />} cursor={{ stroke: "var(--input)" }} />
      {series.map((s) => <Line key={s.key} dataKey={s.key} name={s.label} stroke={s.color} strokeWidth={2} dot={false} connectNulls isAnimationActive={false} />)}
    </LineChart>
  </ResponsiveContainer></>
);

export const ColumnsChart = ({ data, x, series, format, axisFormat = format, height = 220 }: { data: Row[]; x: string; series: { key: string; label: string; color: string }[]; format: Fmt; axisFormat?: Fmt; height?: number }) => (
  <>{series.length > 1 && <Legend items={series} />}<ResponsiveContainer width="100%" height={height}>
    <BarChart data={data} margin={{ top: 12, right: 8, left: 0, bottom: 0 }} barGap={2} accessibilityLayer>
      <CartesianGrid vertical={false} stroke="var(--border)" />
      <XAxis dataKey={x} {...axis} /><YAxis {...axis} width={56} tickFormatter={(v: number) => axisFormat(v)} />
      <Tooltip content={(p) => <Tip {...p} format={format} />} cursor={{ fill: "var(--muted)" }} />
      {series.map((s) => <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color} radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false} />)}
    </BarChart>
  </ResponsiveContainer></>
);

/** Ranked horizontal bars with the value written next to each one. */
export const RankBars = ({ rows, format }: { rows: { label: React.ReactNode; value: number | null; color?: string; note?: string; key: string }[]; format: Fmt }) => {
  const max = Math.max(...rows.map((r) => r.value ?? 0), 1e-9);
  return <ul className="space-y-3">{rows.map((r) => <li key={r.key} className="text-sm"><div className="mb-1 flex justify-between gap-3"><span className="min-w-0 truncate">{r.label}</span><span className="shrink-0 tabular-nums"><span className="font-medium">{format(r.value)}</span>{r.note && <span className="ml-2 text-xs text-muted-foreground">{r.note}</span>}</span></div><div className="h-1.5 rounded-full bg-muted"><div className="h-full rounded-full" style={{ width: `${Math.max(0, ((r.value ?? 0) / max) * 100)}%`, background: r.color ?? "var(--brand)" }} /></div></li>)}</ul>;
};
