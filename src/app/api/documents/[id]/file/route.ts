import { NextResponse } from "next/server";
import { z } from "zod";
import { AppError, errorResponse, getContext } from "@/server/http";
import { must } from "@/server/supabase";

/** Short-lived link to the original file. Storage applies the document's own access rules. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await getContext();
    if (!ctx) throw new AppError(401, "Please sign in");
    const doc = must(await ctx.db.from("documents").select("storage_path").eq("id", z.uuid().parse((await params).id)).single());
    if (!doc.storage_path) throw new AppError(404, "This document has no file");
    const { data, error } = await ctx.db.storage.from("documents").createSignedUrl(doc.storage_path, 60);
    if (error) throw new AppError(404, "File not found");
    return NextResponse.redirect(data.signedUrl);
  } catch (e) { return errorResponse(e); }
}
