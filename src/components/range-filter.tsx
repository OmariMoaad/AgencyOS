"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { lastDays, today, type Range } from "@/domain/dates";
import { Pick } from "./kit";

const PRESETS = [{ value: "7", label: "Last 7 days" }, { value: "30", label: "Last 30 days" }, { value: "90", label: "Last 90 days" }, { value: "custom", label: "Custom dates" }];
export type RangeState = Range & { preset: string };
export const initialRange = (days: number): RangeState => ({ ...lastDays(days), preset: String(days) });

export function RangeFilter({ value, onChange }: { value: RangeState; onChange: (r: RangeState) => void }) {
  const [draft, setDraft] = useState<Range>(value), valid = draft.from && draft.to && draft.from <= draft.to;
  return <><Pick label="Period" value={value.preset} options={PRESETS} onChange={(p) => { if (p === "custom") setDraft(value); onChange(p === "custom" ? { ...value, preset: p } : initialRange(Number(p))); }} />
    {value.preset === "custom" && <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (valid) onChange({ ...draft, preset: "custom" }); }}>
      <Input type="date" aria-label="From" className="w-36 bg-card" value={draft.from} max={today()} onChange={(e) => setDraft({ ...draft, from: e.target.value })} /><Input type="date" aria-label="To" className="w-36 bg-card" value={draft.to} max={today()} onChange={(e) => setDraft({ ...draft, to: e.target.value })} /><Button type="submit" variant="outline" disabled={!valid}>Apply</Button></form>}</>;
}
