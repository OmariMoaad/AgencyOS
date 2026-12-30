import "server-only";
import type { Db } from "./supabase";

/** One passage per call: a long one already uses about half of an Edge Function's CPU budget. */
async function embedOne(db: Db, text: string): Promise<string> {
  for (let attempt = 1; ; attempt++) {
    const { data, error } = await db.functions.invoke<{ embeddings: number[][] }>("embed", { body: { texts: [text] } });
    if (data) return JSON.stringify(data.embeddings[0]);
    if (attempt === 4) throw new Error(`Embedding failed: ${error?.message ?? "no data"}`);
    await new Promise((ok) => setTimeout(ok, attempt * 400)); // a used-up worker is replaced meanwhile
  }
}

/** Vectors come from the `embed` Edge Function (gte-small, 384 dimensions). */
export async function embed(db: Db, texts: string[]): Promise<string[]> {
  const out: string[] = [];
  for (let i = 0; i < texts.length; i += 2) out.push(...(await Promise.all(texts.slice(i, i + 2).map((t) => embedOne(db, t)))));
  return out;
}
