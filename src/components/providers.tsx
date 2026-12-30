"use client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createContext, useContext, useState } from "react";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { Permission, RoleKey } from "@/domain/permissions";
import { ApiError } from "@/lib/api";

export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: (n, e) => n < 2 && !(e instanceof ApiError && e.status < 500) } } }));
  return <QueryClientProvider client={client}><TooltipProvider>{children}</TooltipProvider><Toaster position="bottom-right" /></QueryClientProvider>;
}

export interface Me { id: string; name: string; role: RoleKey; permissions: Permission[]; ai: "claude" | "demo" }
const MeContext = createContext<Me | null>(null);
export const MeProvider = MeContext.Provider;
export function useMe() {
  const me = useContext(MeContext);
  if (!me) throw new Error("useMe needs MeProvider");
  return { ...me, can: (p: Permission) => me.permissions.includes(p) };
}
