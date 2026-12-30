import { api } from "@/server/http";
import { uploadDocument } from "@/server/services/knowledge";
import { must } from "@/server/supabase";

export const maxDuration = 120;
export const GET = api({ permission: "knowledge.read" }, async ({ ctx }) => must(await ctx.db.from("documents").select("id, title, kind, category, mime_type, allowed_roles, status, error, source_url, created_at, document_chunks(count)").order("created_at", { ascending: false })));
export const POST = api({ permission: "knowledge.manage" }, async ({ ctx, request }) => uploadDocument(ctx, await request.formData()));
