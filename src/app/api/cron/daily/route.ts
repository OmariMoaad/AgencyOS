import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { errorResponse } from "@/server/http";
import { syncIntegration } from "@/server/services/integrations";
import { generateReport, runRules } from "@/server/services/intelligence";
import { must, serviceClient } from "@/server/supabase";

export const maxDuration = 300;
/** Nightly: sync everything that is on, check the rules, write the reports. Scheduled in vercel.json. */
export async function GET(request: Request) {
  const given = Buffer.from(request.headers.get("authorization") ?? ""), wanted = Buffer.from(`Bearer ${process.env.CRON_SECRET}`);
  if (!process.env.CRON_SECRET || given.length !== wanted.length || !timingSafeEqual(given, wanted)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const db = serviceClient(), results = [];
    for (const { id } of must(await db.from("organizations").select("id"))) {
      const failed: string[] = [];
      const providers = must(await db.from("integrations").select("provider").eq("organization_id", id).eq("enabled", true)).map((p) => p.provider).filter((p) => p !== "slack");
      // One broken provider must not stop the others. Slack goes last so it carries today's alerts.
      for (const p of providers) await syncIntegration(db, id, p, null).catch(() => failed.push(p));
      const rules = await runRules(db, id);
      await syncIntegration(db, id, "slack", null).catch(() => failed.push("slack"));
      await generateReport(db, id, "daily");
      if (new Date().getUTCDay() === 1) await generateReport(db, id, "weekly");
      results.push({ organization: id, ...rules, failed });
    }
    return NextResponse.json({ results });
  } catch (e) { return errorResponse(e); }
}
