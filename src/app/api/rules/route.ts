import { api } from "@/server/http";
import { must } from "@/server/supabase";

export const GET = api({ permission: "bi.read" }, async ({ ctx }) => must(await ctx.db.from("business_rules").select("*").order("name")));
