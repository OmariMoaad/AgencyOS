/** Rebuilds the fictional agency. Deletes and recreates only that organization. Run: npm run db:seed */
import { readFileSync } from "node:fs";
import { attribute, parseTracking, type CampaignCandidate, type Tracking } from "../src/domain/attribution";
import { measureCall, overallScore, validateAssessment } from "../src/domain/coaching";
import { addDays, DAY_MS, today } from "../src/domain/dates";
import { OPEN_STAGES, STAGES, type Stage } from "../src/domain/pipeline";
import { DEMO_CAMPAIGNS, DEMO_HISTORY_DAYS, demoDay, demoPerson, random } from "../src/integrations/demo-data";
import { PROVIDERS } from "../src/integrations/registry";
import { DEMO_PASSWORD, DEMO_USERS } from "../src/lib/demo";
import type { Database } from "../src/server/database.types";
import { syncIntegration } from "../src/server/services/integrations";
import { generateReport, runRules } from "../src/server/services/intelligence";
import { ingest } from "../src/server/services/knowledge";
import { must, serviceClient } from "../src/server/supabase";

type Insert<T extends keyof Database["public"]["Tables"]> = Database["public"]["Tables"][T]["Insert"];
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
if (!/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(url) && process.env.ALLOW_REMOTE_SEED !== "true")
  throw new Error(`Refusing to create demo accounts with a public password on ${url}. Set ALLOW_REMOTE_SEED=true if this is a throwaway project.`);

const db = serviceClient(), ORG_NAME = "Brindlewick Digital", now = Date.now();
const iso = (ms: number) => new Date(Math.min(ms, now - 60_000)).toISOString();
const batches = async <T,>(rows: T[], write: (part: T[]) => PromiseLike<unknown>) => { for (let i = 0; i < rows.length; i += 400) await write(rows.slice(i, i + 400)); };
const step = (s: string) => console.log(`- ${s}`);

async function clear() {
  for (const o of must(await db.from("organizations").select("id").eq("name", ORG_NAME))) {
    const files = must(await db.from("documents").select("storage_path").eq("organization_id", o.id)).flatMap((d) => d.storage_path ?? []);
    if (files.length) await db.storage.from("documents").remove(files);
    must(await db.from("deals").delete().eq("organization_id", o.id).select("id"));
    must(await db.from("organizations").delete().eq("id", o.id).select("id"));
  }
  const { data } = await db.auth.admin.listUsers({ perPage: 1000 });
  for (const u of data.users) if (DEMO_USERS.some((d) => d.email === u.email)) await db.auth.admin.deleteUser(u.id);
}

async function main() {
  step("Organization, people and rules");
  await clear();
  const org = must(await db.from("organizations").insert({ name: ORG_NAME, monthly_revenue_target: 250_000, target_roas: 3, target_cpl: 70, timezone: "Europe/Berlin" }).select("id").single()).id;
  const departments = must(await db.from("departments").insert(["Management", "Sales", "Marketing", "Client Services"].map((name) => ({ organization_id: org, name }))).select("id, name"));
  const users: { id: string; email: string; name: string; role: string }[] = [];
  for (const u of DEMO_USERS) {
    const { data, error } = await db.auth.admin.createUser({ email: u.email, password: DEMO_PASSWORD, email_confirm: true });
    if (error) throw error;
    must(await db.from("profiles").insert({ id: data.user.id, organization_id: org, department_id: departments.find((d) => d.name === u.department)!.id, role_key: u.role, full_name: u.name, email: u.email, job_title: u.title }).select("id"));
    users.push({ id: data.user.id, email: u.email, name: u.name, role: u.role });
  }
  const user = (first: string) => users.find((u) => u.name.startsWith(first))!;
  must(await db.from("business_rules").insert(([
    ["budget_overspend", "Campaign spending above budget", 15, 3, "critical"], ["cpl_increase", "Cost per lead rising", 35, 7, "warning"], ["roas_below", "ROAS below target", 1.5, 60, "warning"],
    ["lead_volume_drop", "Lead volume falling", 25, 7, "warning"], ["conversion_decline", "Win rate falling", 25, 30, "warning"], ["deal_inactive", "Deals without activity", 14, 7, "warning"],
    ["below_benchmark", "Campaign below platform benchmark", 30, 14, "info"], ["overdue_tasks", "Client work overdue", 3, 7, "info"],
  ] as const).map(([type, name, threshold, window_days, severity]) => ({ organization_id: org, type, name, threshold, window_days, severity }))).select("id"));

  step("Integrations: first demo sync");
  must(await db.from("integrations").insert(PROVIDERS.map((p) => ({ organization_id: org, provider: p.key, enabled: p.key !== "google_sheets", status: p.key === "google_sheets" ? "disconnected" : "demo" }))).select("id"));
  for (const key of ["meta_ads", "google_ads", "tiktok_ads"]) await syncIntegration(db, org, key, user("Nadia").id);

  step("Knowledge base with embeddings");
  const doc = (file: string, title: string, category: string, allowed_roles: string[] | null = null) => {
    const video = file.endsWith(".txt");
    return ingest(db, { organization_id: org, title, category, allowed_roles, kind: video ? "video" : "document", mime_type: video ? "text/plain" : "text/markdown", filename: file, bytes: readFileSync(`demo/knowledge/${file}`), uploaded_by: user("Tomas").id });
  };
  await doc("client-onboarding.md", "Client Onboarding Procedure", "operations");
  await doc("campaign-modifications.md", "Campaign Modification Requests", "operations");
  await doc("campaign-launch.md", "Campaign Launch Requirements", "marketing");
  await doc("client-reporting.md", "Client Reporting Procedure", "operations");
  await doc("sales-playbook.md", "Sales Playbook", "sales_playbook");
  await doc("time-off.md", "Time Off and Remote Work", "hr");
  await doc("video-account-audit.txt", "Training video: Meta account audit", "marketing");
  await doc("pricing-discounts.md", "Pricing and Discount Policy", "finance", ["admin", "manager", "sales"]);
  await doc("compensation.md", "Compensation and Commission Plan", "finance", ["admin", "manager"]);

  step("Leads, attribution and deals");
  const campaigns = must(await db.from("campaigns").select("id, external_id, platform, utm_campaign").eq("organization_id", org));
  const metrics = DEMO_CAMPAIGNS.filter((c) => c.platform !== "email").length; // sanity: ad campaigns synced
  if (campaigns.length !== metrics) throw new Error("Demo campaigns did not sync");
  await syncIntegration(db, org, "systeme_io", user("Nadia").id);
  campaigns.splice(0, campaigns.length, ...must(await db.from("campaigns").select("id, external_id, platform, utm_campaign").eq("organization_id", org)));

  const closers = ["Priya", "Leo", "Marcus", "Hana"].map(user), skill = [1.25, 1.05, 0.62, 1], share = [0.3, 0.55, 0.78, 1];
  const contacts: Insert<"contacts">[] = [], leads: Insert<"leads">[] = [], deals: Insert<"deals">[] = [], history: Insert<"deal_stage_history">[] = [], activities: Insert<"deal_activities">[] = [];
  const LOST = ["Chose another agency", "Budget too small", "No decision", "Bad timing", "Not a fit"], SOURCES = { meta: "Instagram", google: "Google search", tiktok: "TikTok video", email: "Your newsletter" };
  const NOTE = ["Asked for a case study from the same industry.", "Wants to start after the holidays.", "Current agency contract ends next month.", "Decision needs the business partner.", "Very interested in tracking and reporting.", "Sent recap email with next steps."];
  // Chance to move on from each stage. The drop after "Meeting Scheduled" is the bottleneck the demo shows.
  const advance = [0.95, 0.88, 0.86, 0.58, 0.82, 0.8], wait = [4, 4, 5, 7, 7, 8];
  const carry = new Map<string, number>();

  for (let i = DEMO_HISTORY_DAYS; i >= 1; i--) {
    const date = addDays(today(), -i);
    const candidates: CampaignCandidate[] = campaigns.map((c) => ({ ...c, recentClicks: Array.from({ length: 7 }, (_, d) => demoDay(DEMO_CAMPAIGNS.find((x) => x.id === c.external_id)!, addDays(date, -d - 1)).clicks).reduce((a, b) => a + b, 0) }));
    for (const c of [...DEMO_CAMPAIGNS, null]) {
      if (c?.endedDaysAgo && i < c.endedDaysAgo) continue;
      const key = c?.id ?? "none", total = (carry.get(key) ?? random(key)()) + (c ? demoDay(c, date).expectedLeads : 0.7), count = Math.floor(total);
      carry.set(key, total - count);
      for (let n = 0; n < count; n++) {
        const seed = `${key}-${date}-${n}`, r = random(seed), p = demoPerson(seed), created = Date.parse(date) + (8 + r() * 11) * 3_600_000;
        const contact_id = crypto.randomUUID(), lead_id = crypto.randomUUID(), base = "https://brindlewick.example/audit";
        contacts.push({ id: contact_id, organization_id: org, ...p, created_at: iso(created) });
        const kind = r(), clickId = c && { meta: "fbclid", google: "gclid", tiktok: "ttclid", email: null }[c.platform];
        let landing_url: string | null = null, tracking: Tracking = {};
        if (c && (kind < 0.76 || (kind < 0.9 && !clickId))) landing_url = `${base}?utm_source=${c.platform === "email" ? "newsletter" : c.platform}&utm_medium=${c.platform === "email" ? "email" : "paid"}&utm_campaign=${c.utm}${clickId ? `&${clickId}=demo${Math.floor(r() * 1e9)}` : ""}`;
        else if (c && kind < 0.9) landing_url = `${base}?${clickId}=demo${Math.floor(r() * 1e9)}`;
        else if (c && kind < 0.96) tracking = { self_reported_source: SOURCES[c.platform] };
        if (landing_url) tracking = parseTracking(landing_url);
        leads.push({ id: lead_id, organization_id: org, contact_id, source: "website", external_id: seed, landing_url, ...tracking, ...attribute(tracking, candidates), created_at: iso(created) });

        const quality = c?.quality ?? 1.1;
        if (r() > 0.23 * Math.min(1.3, 0.6 + quality * 0.4)) continue;
        const pick = r(), k = share.findIndex((s) => pick < s), closer = closers[k]!, deal_id = crypto.randomUUID();
        const plan = r(), value = Math.round((plan < 0.45 ? 2400 : plan < 0.85 ? 4800 : 8500) * (plan < 0.45 ? 1 : 0.9 + r() * 0.6) / 50) * 50;
        let at = created + r() * 6 * 3_600_000, stage: Stage = "new_lead", closed_at: string | null = null, lost_reason: string | null = null, entered = at;
        history.push({ deal_id, organization_id: org, from_stage: null, to_stage: stage, changed_by: closer.id, changed_at: iso(at) });
        for (let s = 0; s < 6; s++) {
          const next = at + wait[s]! * (0.4 + r() * 1.2) * DAY_MS;
          const boost = s >= 3 ? skill[k]! * (0.75 + quality * 0.25) : 1, go = r() < Math.min(0.95, advance[s]! * boost);
          if (next > now) break;
          // Some deals simply go quiet instead of being closed.
          if (!go && r() < 0.09 && now - next < 45 * DAY_MS) break;
          const to: Stage = go ? (s === 5 ? "won" : OPEN_STAGES[s + 1]!) : "lost";
          history.push({ deal_id, organization_id: org, from_stage: stage, to_stage: to, changed_by: closer.id, changed_at: iso(next) });
          at = entered = next; stage = to;
          if (r() < 0.55) activities.push({ organization_id: org, deal_id, author_id: closer.id, type: (["note", "call", "email", "meeting"] as const)[Math.floor(r() * 4)]!, body: NOTE[Math.floor(r() * NOTE.length)]!, created_at: iso(next + 3_600_000) });
          if (to === "won" || to === "lost") { closed_at = iso(next); if (to === "lost") lost_reason = LOST[Math.floor(r() * LOST.length)]!; break; }
        }
        const open = !closed_at;
        const unowned = open && stage === "new_lead" && r() < 0.35;
        deals.push({ id: deal_id, organization_id: org, title: `${p.company} – ${value >= 8000 ? "Scale" : value >= 4000 ? "Growth" : "Starter"} retainer`, contact_id, lead_id, owner_id: unowned ? null : closer.id, stage, value, closed_at, lost_reason,
          expected_close_date: new Date(created + (28 + r() * 40) * DAY_MS).toISOString().slice(0, 10), created_at: iso(created), stage_changed_at: iso(entered), last_activity_at: iso(at) });
        if (open && !unowned && r() < 0.35) activities.push({ organization_id: org, deal_id, author_id: closer.id, type: "follow_up", body: ["Call to confirm the budget", "Send the updated proposal", "Check in after their board meeting", "Share the case study"][Math.floor(r() * 4)]!, due_at: new Date(now + (r() * 9 - 2) * DAY_MS).toISOString(), created_at: iso(at) });
      }
    }
  }
  await batches(contacts, (x) => db.from("contacts").insert(x).select("id").then(must));
  await batches(leads, (x) => db.from("leads").insert(x).select("id").then(must));
  await batches(deals, (x) => db.from("deals").insert(x).select("id").then(must));
  // The insert trigger logged one history row per deal. Replace those with the full simulated path.
  must(await db.from("deal_stage_history").delete().eq("organization_id", org).select("id"));
  await batches(history, (x) => db.from("deal_stage_history").insert(x).select("id").then(must));
  await batches(activities, (x) => db.from("deal_activities").insert(x).select("id").then(must));

  step("Calls with sample analyses");
  const samples = JSON.parse(readFileSync("demo/calls/analyses.json", "utf8")) as Record<string, unknown>;
  const playbook = must(await db.from("documents").select("id, title").eq("organization_id", org).eq("category", "sales_playbook").single());
  for (const [key, title, who, ago] of [["strong-discovery", "Discovery call with Daniel, physiotherapy clinics", "Priya", 2], ["rushed-pitch", "First call with Olivia, furniture shop", "Marcus", 3], ["price-objection", "Proposal review with Farid, language school", "Leo", 5]] as const) {
    const transcript = readFileSync(`demo/calls/${key}.txt`, "utf8"), closer = user(who), called_at = iso(now - ago * DAY_MS);
    const call = must(await db.from("sales_calls").insert({ organization_id: org, closer_id: closer.id, title, transcript, called_at }).select("id").single());
    const assessment = validateAssessment(samples[key], transcript);
    must(await db.from("call_analyses").insert({ organization_id: org, call_id: call.id, mode: "sample", overall_score: overallScore(assessment), assessment, measurements: measureCall(transcript, closer.name), playbook_sources: [playbook] }).select("id"));
  }

  step("Remaining demo syncs, alerts and reports");
  for (const key of ["clickup", "google_docs", "external_crm", "call_transcription"]) await syncIntegration(db, org, key, user("Nadia").id);
  must(await db.from("alerts").insert([
    { title: "Fewer leads are coming in", message: "New leads fell to 9.4 per day over the last 7 days, 31% below the 7 days before (13.6 per day).", severity: "warning", ago: 46, link: "/marketing" },
    { title: "Founder Stories is over budget", message: "Founder Stories spent 24% more than its budget over the last 3 days ($316 against $255).", severity: "critical", ago: 29, link: "/marketing" },
    { title: "Win rate is falling", message: "The team won 24% of closed deals over the last 30 days, down from 35% in the 30 days before.", severity: "warning", ago: 18, link: "/sales/performance" },
  ].map(({ ago, ...a }) => ({ ...a, organization_id: org, dedupe_key: `history:${ago}`, status: "resolved", handled_by: user("Tomas").id, created_at: iso(now - ago * DAY_MS), last_seen_at: iso(now - (ago - 1) * DAY_MS), resolved_at: iso(now - (ago - 2) * DAY_MS) }))).select("id"));
  console.log("  ", await runRules(db, org));
  await syncIntegration(db, org, "slack", user("Nadia").id);
  await generateReport(db, org, "daily"); await generateReport(db, org, "weekly");
  must(await db.from("notifications").insert([
    { user_id: user("Priya").id, title: "Call report ready", body: "Your discovery call with Daniel has been reviewed.", link: "/coaching" }, { user_id: user("Marcus").id, title: "Call report ready", body: "Your first call with Olivia has been reviewed.", link: "/coaching" },
    { user_id: user("Ruby").id, title: "New document", body: "Content Approval Workflow was added to the knowledge base.", link: "/knowledge" },
  ].map((n) => ({ ...n, organization_id: org }))).select("id"));
  // Bulk loading is not user activity, so the history starts with a few believable entries.
  must(await db.from("audit_logs").delete().eq("organization_id", org).select("id"));
  must(await db.from("audit_logs").insert(([["Nadia", "update", "business_rules", "Campaign spending above budget", 9, { threshold: { from: 25, to: 15 } }], ["Tomas", "insert", "documents", "Sales Playbook", 7, {}], ["Elif", "update", "campaigns", "Founder Stories", 5, { daily_budget: { from: 95, to: 85 } }], ["Nadia", "update", "profiles", "Hana Sato", 3, { role_key: { from: "employee", to: "sales" } }], ["Tomas", "insert", "documents", "Pricing and Discount Policy", 1, {}]] as const)
    .map(([who, action, entity_type, summary, ago, changes]) => ({ organization_id: org, actor_id: user(who).id, action, entity_type, entity_id: "seed", summary, changes, created_at: iso(now - ago * DAY_MS) }))).select("id"));
  const won = deals.filter((d) => d.stage === "won");
  console.log(`Done: ${leads.length} leads, ${deals.length} deals (${won.length} won, $${won.reduce((s, d) => s + Number(d.value), 0).toLocaleString("en-US")}), stages ${STAGES.map((s) => `${s}:${deals.filter((d) => d.stage === s).length}`).join(" ")}`);
}
main().catch((e) => { console.error(e); process.exit(1); });
