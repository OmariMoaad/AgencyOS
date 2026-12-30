"use client";
import { formatDistanceToNow } from "date-fns";
import { Bell, BookOpen, ChartNoAxesColumn, ChevronsUpDown, Headphones, KanbanSquare, LayoutDashboard, LogOut, Megaphone, Menu, Plug, Settings, Users, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import type { GET as Notifications } from "@/app/api/notifications/route";
import { Logo } from "@/components/logo";
import { MeProvider, type Me } from "@/components/providers";
import { signOut } from "@/components/sign-out";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { Permission } from "@/domain/permissions";
import { Initials } from "@/components/kit";
import { useApi, useSend } from "@/lib/api";

const NAV: { href: string; label: string; icon: LucideIcon; needs?: Permission }[] = [
  { href: "/", label: "Overview", icon: LayoutDashboard }, { href: "/marketing", label: "Marketing", icon: Megaphone, needs: "marketing.read" },
  { href: "/sales", label: "Sales Pipeline", icon: KanbanSquare, needs: "sales.read" }, { href: "/knowledge", label: "AI Knowledge", icon: BookOpen, needs: "knowledge.read" },
  { href: "/coaching", label: "Call Coaching", icon: Headphones, needs: "coaching.use" }, { href: "/intelligence", label: "Business Intelligence", icon: ChartNoAxesColumn, needs: "bi.read" },
  { href: "/integrations", label: "Integrations", icon: Plug, needs: "integrations.read" }, { href: "/team", label: "Team & Access", icon: Users }, { href: "/settings", label: "Settings", icon: Settings },
];

function Sidebar({ me, org, onNavigate }: { me: Me; org: string; onNavigate?: () => void }) {
  const path = usePathname();
  return <div className="flex h-full flex-col bg-sidebar text-sm text-sidebar-foreground">
    <div className="px-5 pt-5 pb-6"><Logo className="text-base text-white" /><p className="mt-1 pl-8 text-xs">{org}</p></div>
    <nav aria-label="Main" className="flex-1 space-y-0.5 overflow-y-auto px-3">{NAV.filter((n) => !n.needs || me.permissions.includes(n.needs)).map(({ href, label, icon: Icon }) => {
      const active = href === "/" ? path === "/" : path.startsWith(href);
      return <Link prefetch={false} key={href} href={href} onClick={onNavigate} aria-current={active ? "page" : undefined} className="flex items-center gap-3 rounded-md px-2.5 py-2 outline-none hover:bg-sidebar-accent hover:text-white focus-visible:ring-2 focus-visible:ring-sidebar-ring aria-[current=page]:bg-sidebar-accent aria-[current=page]:font-medium aria-[current=page]:text-white aria-[current=page]:[&_svg]:text-sidebar-primary"><Icon className="size-4" />{label}</Link>;
    })}</nav>
    {me.ai === "demo" && <p className="mx-3 mb-3 rounded-md border border-sidebar-border px-3 py-2 text-xs leading-relaxed">AI is in demo mode. Add a Claude credential for live answers.</p>}
    <DropdownMenu><DropdownMenuTrigger className="m-3 mt-0 flex items-center gap-2.5 rounded-md border-t border-sidebar-border px-2 py-2.5 text-left outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring"><Initials name={me.name} className="size-7 bg-sidebar-accent text-white" /><span className="min-w-0 flex-1"><span className="block truncate font-medium text-white">{me.name}</span><span className="block text-xs capitalize">{me.role}</span></span><ChevronsUpDown className="size-4" /></DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-52"><DropdownMenuItem onSelect={() => void signOut()}><LogOut />Sign out</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
  </div>;
}

function NotificationBell() {
  const list = useApi<typeof Notifications>("/api/notifications", { refetchInterval: 60_000 }), router = useRouter();
  const read = useSend<unknown, { id?: string }>((body) => ({ url: "/api/notifications", method: "PATCH", body }), { refresh: ["notifications"] });
  const unread = list.data?.filter((n) => !n.read_at).length ?? 0;
  return <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="relative" aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}><Bell />{unread > 0 && <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-medium text-white">{unread}</span>}</Button></DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="w-80"><div className="flex items-center justify-between px-2 py-1.5 text-sm font-medium">Notifications{unread > 0 && <button className="text-xs font-normal text-brand hover:underline" onClick={() => read.mutate({})}>Mark all as read</button>}</div>
      {list.data?.length ? list.data.slice(0, 7).map((n) => <DropdownMenuItem key={n.id} className="items-start gap-2.5 py-2" onSelect={() => { if (!n.read_at) read.mutate({ id: n.id }); if (n.link) router.push(n.link); }}><span className={`mt-1.5 size-1.5 shrink-0 rounded-full ${n.read_at ? "bg-transparent" : "bg-brand"}`} /><span className="min-w-0"><span className="block font-medium">{n.title}</span><span className="line-clamp-2 text-xs text-muted-foreground">{n.body}</span><span className="text-xs text-muted-foreground">{formatDistanceToNow(new Date(n.created_at), { addSuffix: true })}</span></span></DropdownMenuItem>) : <p className="px-2 py-6 text-center text-sm text-muted-foreground">You are up to date.</p>}
    </DropdownMenuContent></DropdownMenu>;
}

export function Shell({ me, org, children }: { me: Me; org: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return <MeProvider value={me}>
    <aside className="fixed inset-y-0 left-0 z-20 hidden w-60 lg:block"><Sidebar me={me} org={org} /></aside>
    <div className="lg:pl-60">
      <div className="sticky top-0 z-10 flex h-13 items-center gap-2 border-b bg-background/95 px-4 lg:px-8">
        <Sheet open={open} onOpenChange={setOpen}><SheetTrigger asChild><Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu"><Menu /></Button></SheetTrigger><SheetContent side="left" className="w-64 gap-0 border-0 p-0" showCloseButton={false} aria-describedby={undefined}><SheetTitle className="sr-only">Menu</SheetTitle><Sidebar me={me} org={org} onNavigate={() => setOpen(false)} /></SheetContent></Sheet>
        <div className="ml-auto"><NotificationBell /></div>
      </div>
      <main className="mx-auto max-w-[1400px] px-4 py-6 lg:px-8">{children}</main>
    </div>
  </MeProvider>;
}
