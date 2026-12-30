// Turns text into 384-dimension vectors with gte-small, which ships inside the
// Supabase Edge Runtime. No third-party embedding key and no data leaves Supabase.
import { createClient } from "npm:@supabase/supabase-js@2";

const session = new Supabase.ai.Session("gte-small");

Deno.serve(async (req) => {
  // Accept the project's secret key (seed, cron) or a signed-in user's token.
  const token = req.headers.get("Authorization")?.replace("Bearer ", "") ?? "";
  const secrets = Object.values(JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}"));
  const trusted = [...secrets, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")].includes(req.headers.get("apikey") ?? "");
  if (!trusted) {
    const auth = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!).auth;
    const { data } = await auth.getUser(token);
    if (!data.user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await req.json().catch(() => null);
  const texts = body?.texts;
  if (!Array.isArray(texts) || texts.length < 1 || texts.length > 16 || texts.some((t) => typeof t !== "string" || !t || t.length > 8000)) {
    return Response.json({ error: "Send { texts: string[] } with 1 to 16 items" }, { status: 400 });
  }
  const embeddings = [];
  for (const text of texts) embeddings.push(await session.run(text, { mean_pool: true, normalize: true }));
  return Response.json({ embeddings });
});
