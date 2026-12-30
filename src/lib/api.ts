import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { Handler } from "@/server/http";

export class ApiError extends Error { constructor(public status: number, message: string) { super(message); } }
export type Result<H> = H extends Handler<infer R> ? R : never;

export async function request<T>(url: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const form = init?.body instanceof FormData;
  const res = await fetch(url, { method: init?.method, headers: init?.body && !form ? { "content-type": "application/json" } : undefined, body: form ? (init!.body as FormData) : init?.body ? JSON.stringify(init.body) : undefined })
    .catch(() => { throw new ApiError(0, "No connection to the server"); });
  const data = await res.json().catch(() => null);
  if (res.status === 401) window.location.assign("/login");
  if (!res.ok) throw new ApiError(res.status, data?.error ?? "Something went wrong");
  return data as T;
}

/** The first path segments are the cache key, so ["/api/deals"] also refreshes every deal page. */
const keyOf = (url: string) => url.replace("/api/", "").split(/[/?]/);
export const useApi = <H,>(url: string | null, opts: { refetchInterval?: number } = {}) =>
  useQuery({ queryKey: url ? keyOf(url) : ["none"], queryFn: () => request<Result<H>>(url!), enabled: url !== null, ...opts });

/** Sends a change, refreshes what it touches, and says what happened. */
export function useSend<H, V = void>(make: (v: V) => { url: string; method?: string; body?: unknown }, opts: { refresh?: string[]; success?: string | ((r: Result<H>) => string); onSuccess?: (r: Result<H>, v: V) => void } = {}) {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (v: V) => { const { url, method = "POST", body } = make(v); return request<Result<H>>(url, { method, body }); },
    onSuccess: (r, v) => {
      if (opts.success) toast.success(typeof opts.success === "function" ? opts.success(r) : opts.success);
      opts.onSuccess?.(r, v);
    },
    onError: (e) => { toast.error(e.message); },
    onSettled: () => Promise.all((opts.refresh ?? []).map((k) => cache.invalidateQueries({ queryKey: [k] }))),
  });
}
