import { z } from "zod";
import { api } from "@/server/http";
import { must } from "@/server/supabase";

export const GET = api({ query: z.object({ kind: z.enum(["knowledge", "analyst"]) }) }, async ({ ctx, query }) => must(await ctx.db.from("conversations").select("id, title, updated_at").eq("kind", query.kind).order("updated_at", { ascending: false }).limit(30)));
