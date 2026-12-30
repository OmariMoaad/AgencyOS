"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { format } from "date-fns";
import { FileText, FolderOpen, Lock, Search, Trash2, Upload, Video } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import type { GET, POST } from "@/app/api/documents/route";
import { Empty, Field, Load, PageHeader, Panel, Pick } from "@/components/kit";
import { useMe } from "@/components/providers";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { ROLES, type RoleKey } from "@/domain/permissions";
import { useApi, useSend } from "@/lib/api";
import { KnowledgeNav } from "./knowledge";

const CATEGORY = { general: "General", sales_playbook: "Sales playbook", operations: "Operations", marketing: "Marketing", hr: "People", finance: "Finance" } as const;
const options = Object.entries(CATEGORY).map(([value, label]) => ({ value: value as keyof typeof CATEGORY, label }));
const form = z.object({ title: z.string().trim().min(1, "Give the document a title"), source_url: z.union([z.literal(""), z.url("Paste the full address")]), text: z.string() });

function UploadDialog({ onClose }: { onClose: () => void }) {
  const [kind, setKind] = useState<"document" | "video">("document"), [category, setCategory] = useState<keyof typeof CATEGORY>("general"), [roles, setRoles] = useState<RoleKey[]>([]), [file, setFile] = useState<File | null>(null);
  const { register, handleSubmit, setValue, getValues, formState: { errors } } = useForm<z.infer<typeof form>>({ resolver: zodResolver(form), defaultValues: { title: "", source_url: "", text: "" } });
  const send = useSend<typeof POST, z.infer<typeof form>>((v) => { const body = new FormData(); Object.entries({ ...v, kind, category, allowed_roles: roles.join(",") }).forEach(([k, x]) => body.set(k, x)); if (file) body.set("file", file); return { url: "/api/documents", body }; }, { refresh: ["documents"], success: (r) => `Ready to search. Split into ${r.chunks} passages`, onSuccess: onClose });
  return <Dialog open onOpenChange={(o) => !o && onClose()}><DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg"><DialogHeader><DialogTitle>Add to the knowledge base</DialogTitle><DialogDescription>PDF, TXT or Markdown, up to 10 MB. For a video, add its transcript with timestamps.</DialogDescription></DialogHeader>
    <form className="space-y-4" noValidate onSubmit={handleSubmit((v) => send.mutate(v))}><div className="grid grid-cols-2 gap-3"><Field label="Type"><Pick label="Type" className="w-full" value={kind} onChange={setKind} options={[{ value: "document", label: "Document" }, { value: "video", label: "Video transcript" }]} /></Field><Field label="Category"><Pick label="Category" className="w-full" value={category} onChange={setCategory} options={options} /></Field></div>
      <Field label="File"><Input type="file" accept={kind === "video" ? ".txt,.md" : ".pdf,.txt,.md,.markdown"} onChange={(e) => { const f = e.target.files?.[0] ?? null; setFile(f); if (f && !getValues("title")) setValue("title", f.name.replace(/\.\w+$/, "").replace(/[-_]+/g, " ")); }} /></Field>
      {kind === "video" && <><Field label="Or paste the transcript" hint="Start lines with a time, like [02:15]."><Textarea rows={5} placeholder="[00:00] Welcome to the training" {...register("text")} /></Field><Field label="Video address" error={errors.source_url?.message}><Input placeholder="https://" {...register("source_url")} /></Field></>}
      <Field label="Title" error={errors.title?.message}><Input {...register("title")} /></Field>
      <fieldset className="text-sm"><legend className="font-medium">Who can read it?</legend><p className="mb-2 text-xs text-muted-foreground">{roles.length ? "Only these roles, plus admins and managers." : "Everyone. Tick roles to restrict it."}</p><div className="flex flex-wrap gap-x-4 gap-y-2">{ROLES.map((r) => <label key={r} className="flex items-center gap-1.5 capitalize"><input type="checkbox" className="size-4 accent-brand" checked={roles.includes(r)} onChange={(e) => setRoles(e.target.checked ? [...roles, r] : roles.filter((x) => x !== r))} />{r}</label>)}</div></fieldset>
      <Button type="submit" className="w-full" disabled={send.isPending}>{send.isPending ? "Reading and indexing" : "Add document"}</Button></form></DialogContent></Dialog>;
}

export function DocumentsView() {
  const me = useMe(), manage = me.can("knowledge.manage"), query = useApi<typeof GET>("/api/documents"), [q, setQ] = useState(""), [category, setCategory] = useState<keyof typeof CATEGORY | "all">("all"), [adding, setAdding] = useState(false);
  const remove = useSend<unknown, string>((id) => ({ url: `/api/documents/${id}`, method: "DELETE" }), { refresh: ["documents"], success: "Document deleted" });
  return <><PageHeader title="AI Knowledge" description="The documents the assistant can answer from.">{manage && <Button onClick={() => setAdding(true)}><Upload />Add document</Button>}</PageHeader><KnowledgeNav />
    <Panel title="Documents" flush action={<div className="flex flex-wrap gap-2"><div className="relative"><Search className="absolute top-2 left-2.5 size-4 text-muted-foreground" /><Input className="w-48 pl-8" placeholder="Find a document" aria-label="Find a document" value={q} onChange={(e) => setQ(e.target.value)} /></div><Pick label="Category" value={category} onChange={setCategory} options={[{ value: "all", label: "All categories" }, ...options]} /></div>}><Load query={query}>{(all) => { const rows = all.filter((d) => (category === "all" || d.category === category) && d.title.toLowerCase().includes(q.toLowerCase())); return rows.length ? <Table className="border-t"><TableHeader><TableRow><TableHead className="pl-5">Title</TableHead><TableHead>Category</TableHead><TableHead>Access</TableHead><TableHead className="text-right">Passages</TableHead><TableHead>Added</TableHead>{manage && <TableHead><span className="sr-only">Delete</span></TableHead>}</TableRow></TableHeader>
      <TableBody>{rows.map((d) => <TableRow key={d.id}><TableCell className="pl-5"><a href={`/api/documents/${d.id}/file`} target="_blank" rel="noreferrer" className="flex items-center gap-2.5 font-medium hover:text-brand hover:underline">{d.kind === "video" ? <Video className="size-4 text-muted-foreground" /> : <FileText className="size-4 text-muted-foreground" />}{d.title}</a>{d.status !== "ready" && <p className={`mt-0.5 pl-6.5 text-xs ${d.status === "failed" ? "text-destructive" : "text-muted-foreground"}`}>{d.status === "failed" ? d.error : "Processing"}</p>}</TableCell><TableCell className="text-muted-foreground">{CATEGORY[d.category as keyof typeof CATEGORY]}</TableCell>
        <TableCell>{d.allowed_roles ? <Badge variant="outline" className="capitalize"><Lock />{d.allowed_roles.join(", ")}</Badge> : <span className="text-muted-foreground">Everyone</span>}</TableCell><TableCell className="text-right tabular-nums">{d.document_chunks[0]?.count ?? 0}</TableCell><TableCell className="whitespace-nowrap text-muted-foreground">{format(new Date(d.created_at), "d MMM yyyy")}</TableCell>
        {manage && <TableCell className="pr-4 text-right"><AlertDialog><AlertDialogTrigger asChild><Button variant="ghost" size="icon-sm" aria-label={`Delete ${d.title}`}><Trash2 /></Button></AlertDialogTrigger><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Delete “{d.title}”?</AlertDialogTitle><AlertDialogDescription>The file and its passages are removed for everyone. The assistant can no longer answer from it.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Keep it</AlertDialogCancel><AlertDialogAction onClick={() => remove.mutate(d.id)}>Delete</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog></TableCell>}</TableRow>)}</TableBody></Table> : <Empty icon={FolderOpen} title="No documents found">{all.length ? "Try another word or category." : "Add your first procedure so the assistant has something to answer from."}</Empty>; }}</Load></Panel>{adding && <UploadDialog onClose={() => setAdding(false)} />}</>;
}
