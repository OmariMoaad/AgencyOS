"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Copy, Search, UserPlus } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import type { GET, POST } from "@/app/api/team/route";
import { Field, Initials, Load, PageHeader, Panel, Pick } from "@/components/kit";
import { useMe } from "@/components/providers";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ROLES, type RoleKey } from "@/domain/permissions";
import { useApi, useSend, type Result } from "@/lib/api";

const schema = z.object({ full_name: z.string().trim().min(1, "Enter a name"), email: z.email("Enter a valid email"), job_title: z.string() });
const roleOptions = ROLES.map((r) => ({ value: r, label: r[0]!.toUpperCase() + r.slice(1) }));
const departmentOptions = (d: Result<typeof GET>) => [{ value: "none", label: "No department" }, ...d.departments.map((x) => ({ value: x.id, label: x.name }))];

function Invite({ data, onClose }: { data: Result<typeof GET>; onClose: () => void }) {
  const [role, setRole] = useState<RoleKey>("employee"), [department, setDepartment] = useState("none"), [link, setLink] = useState<string | null>(null), { register, handleSubmit, formState: { errors } } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema), defaultValues: { job_title: "" } });
  const send = useSend<typeof POST, z.infer<typeof schema>>((v) => ({ url: "/api/team", body: { ...v, role_key: role, department_id: department === "none" ? null : department } }), { refresh: ["team", "audit"], onSuccess: (r) => setLink(r.link) });
  return <Dialog open onOpenChange={(o) => !o && onClose()}><DialogContent><DialogHeader><DialogTitle>{link ? "Send this link" : "Invite someone"}</DialogTitle><DialogDescription>{link ? "It works once and lets them choose a password. It is not shown again." : "You get a private link to pass on. No email is sent."}</DialogDescription></DialogHeader>
    {link ? <div className="flex gap-2"><Input readOnly value={link} aria-label="Invitation link" className="font-mono text-xs" /><Button onClick={() => navigator.clipboard.writeText(link).then(() => toast.success("Link copied"), () => toast.error("Copy it by hand"))}><Copy />Copy</Button></div> : <form className="space-y-4" noValidate onSubmit={handleSubmit((v) => send.mutate(v))}><Field label="Name" error={errors.full_name?.message}><Input {...register("full_name")} /></Field><Field label="Email" error={errors.email?.message}><Input type="email" {...register("email")} /></Field><Field label="Job title"><Input {...register("job_title")} /></Field><div className="grid grid-cols-2 gap-3"><Field label="Role" hint={data.roles.find((r) => r.key === role)?.description}><Pick label="Role" className="w-full" value={role} onChange={setRole} options={roleOptions} /></Field><Field label="Department"><Pick label="Department" className="w-full" value={department} onChange={setDepartment} options={departmentOptions(data)} /></Field></div><Button type="submit" disabled={send.isPending}>Create invitation</Button></form>}</DialogContent></Dialog>;
}

export function TeamView() {
  const me = useMe(), manage = me.can("users.manage"), query = useApi<typeof GET>("/api/team"), [q, setQ] = useState(""), [inviting, setInviting] = useState(false);
  const save = useSend<unknown, { id: string } & Record<string, unknown>>(({ id, ...body }) => ({ url: `/api/team/${id}`, method: "PATCH", body }), { refresh: ["team", "audit"], success: "Access updated" });
  return <><PageHeader title="Team & Access" description={manage ? "Who works here and what each role may see. The database enforces these rules, not only the screens." : "Your colleagues and what each role may see."}>{manage && <Button onClick={() => setInviting(true)}><UserPlus />Invite someone</Button>}</PageHeader>
    <Load query={query} height={560}>{(d) => <div className="space-y-5"><Panel title="People" flush action={<div className="relative"><Search className="absolute top-2 left-2.5 size-4 text-muted-foreground" /><Input className="w-52 pl-8" placeholder="Name or email" aria-label="Find a person" value={q} onChange={(e) => setQ(e.target.value)} /></div>}><Table className="border-t"><TableHeader><TableRow><TableHead className="pl-5">Name</TableHead><TableHead>Department</TableHead><TableHead>Role</TableHead><TableHead className="pr-5">Active</TableHead></TableRow></TableHeader><TableBody>{d.people.filter((p) => `${p.full_name} ${p.email}`.toLowerCase().includes(q.toLowerCase())).map((p) => <TableRow key={p.id}><TableCell className="pl-5"><span className="flex items-center gap-3"><Initials name={p.full_name} className="size-7" /><span><span className="font-medium">{p.full_name}{p.id === me.id && <span className="font-normal text-muted-foreground"> (you)</span>}</span><span className="block text-xs text-muted-foreground">{p.job_title ? `${p.job_title} · ` : ""}{p.email}</span></span></span></TableCell>
      <TableCell>{manage ? <Pick label={`Department of ${p.full_name}`} className="w-40" value={p.department_id ?? "none"} onChange={(v) => save.mutate({ id: p.id, department_id: v === "none" ? null : v })} options={departmentOptions(d)} /> : (p.department?.name ?? "–")}</TableCell><TableCell>{manage ? <Pick label={`Role of ${p.full_name}`} className="w-32" value={p.role_key as RoleKey} onChange={(role_key) => save.mutate({ id: p.id, role_key })} options={roleOptions} /> : <span className="capitalize">{p.role_key}</span>}</TableCell><TableCell className="pr-5">{manage ? <Switch checked={p.is_active} disabled={p.id === me.id} onCheckedChange={(is_active) => save.mutate({ id: p.id, is_active })} aria-label={`${p.full_name} may sign in`} /> : p.is_active ? "Yes" : "No"}</TableCell></TableRow>)}</TableBody></Table></Panel>
      <Panel title="What each role may do" flush><Table className="border-t"><TableHeader><TableRow><TableHead className="pl-5">Permission</TableHead>{d.roles.map((r) => <TableHead key={r.key} className="text-center">{r.name}</TableHead>)}</TableRow></TableHeader><TableBody>{d.permissions.map((p) => <TableRow key={p.key}><TableCell className="pl-5">{p.description}</TableCell>{d.roles.map((r) => <TableCell key={r.key} className="text-center">{r.permissions.includes(p.key) ? <Check className="mx-auto size-4 text-brand" aria-label="Yes" /> : <span className="text-input" aria-label="No">–</span>}</TableCell>)}</TableRow>)}</TableBody></Table></Panel>{inviting && <Invite data={d} onClose={() => setInviting(false)} />}</div>}</Load></>;
}
