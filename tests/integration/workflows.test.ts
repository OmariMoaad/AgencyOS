import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { CATEGORIES } from "@/domain/coaching";
import { lastDays } from "@/domain/dates";
import { syncIntegration } from "@/server/services/integrations";
import { runRules } from "@/server/services/intelligence";
import { totalsBy } from "@/server/services/marketing";
import { admin, orgId } from "./helpers";

let org = "", server: Server, received: { url: string; body: Record<string, unknown> }[] = [], replies: { status?: number; json: unknown }[] = [];
const message = (content: unknown[], stop_reason = "end_turn") => ({ json: { id: "msg_test", type: "message", role: "assistant", model: "test", content, stop_reason, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } } });

/** Stands in for Slack and for the Claude API, so the real request code runs without a credential. */
beforeAll(async () => {
  org = await orgId();
  server = createServer((req, res) => { let raw = ""; req.on("data", (c) => (raw += c)); req.on("end", () => { received.push({ url: req.url!, body: JSON.parse(raw) }); const r = replies.shift() ?? { status: 500, json: {} }; res.writeHead(r.status ?? 200, { "content-type": "application/json" }).end(JSON.stringify(r.json)); }); });
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  vi.stubEnv("ANTHROPIC_BASE_URL", base); vi.stubEnv("ANTHROPIC_API_KEY", "not-a-real-key"); vi.stubEnv("SLACK_WEBHOOK_URL", `${base}/slack`);
});
afterAll(async () => {
  vi.unstubAllEnvs(); server.close();
  await admin.from("synchronization_logs").delete().eq("organization_id", org).eq("mode", "live");
  await syncIntegration(admin, org, "slack", null); // no webhook any more, so the status returns to Demo
});

describe("alerts and syncs", () => {
  it("running the rules twice creates no duplicates", async () => {
    await runRules(admin, org);
    const open = async () => (await admin.from("alerts").select("dedupe_key").eq("organization_id", org).neq("status", "resolved")).data!.map((a) => a.dedupe_key).sort();
    const before = await open();
    expect((await runRules(admin, org)).created).toBe(0);
    expect(await open()).toEqual(before);
    expect(new Set(before).size).toBe(before.length);
  });
  it("repeating a demo sync does not count spend or leads twice", async () => {
    const state = async () => ({ totals: (await totalsBy(admin, "campaign", lastDays(30), { org })), leads: (await admin.from("leads").select("id", { count: "exact", head: true }).eq("organization_id", org)).count });
    await syncIntegration(admin, org, "meta_ads", null); await syncIntegration(admin, org, "systeme_io", null);
    const before = await state();
    await syncIntegration(admin, org, "meta_ads", null); await syncIntegration(admin, org, "systeme_io", null);
    expect(await state()).toEqual(before);
    expect((await admin.from("integrations").select("status").eq("organization_id", org).eq("provider", "meta_ads").single()).data!.status).toBe("demo");
  });
  const slack = async () => (await admin.from("integrations").select("status").eq("organization_id", org).eq("provider", "slack").single()).data!.status;
  it("Slack is connected only after it accepts a message, and a failure is retried", async () => {
    received = []; replies = [{ status: 403, json: {} }];
    await expect(syncIntegration(admin, org, "slack", null)).rejects.toThrow();
    expect(await slack()).toBe("disconnected");
    replies = [{ json: "ok" }];
    await syncIntegration(admin, org, "slack", null);
    expect(await slack()).toBe("connected");
    expect(String(received.at(-1)!.body.text)).toContain("open alerts");
  });
});

describe("Claude requests", () => {
  it("sends the model, the fallback and a schema, and returns validated data", async () => {
    const { askJson } = await import("@/server/ai");
    received = []; replies = [message([{ type: "text", text: JSON.stringify({ score: 7 }) }])];
    expect(await askJson(z.object({ score: z.number() }), "system", "prompt")).toEqual({ score: 7 });
    expect(received[0]!.body).toMatchObject({ model: "claude-opus-5-6", fallbacks: "default", output_config: { format: { type: "json_schema" } } });
  });
  it("rejects output that does not match the schema", async () => {
    const { askJson } = await import("@/server/ai");
    replies = [message([{ type: "text", text: JSON.stringify({ score: "high" }) }])];
    await expect(askJson(z.object({ score: z.number() }), "s", "p")).rejects.toThrow();
  });
  it("reports a refusal and a cut-off answer instead of showing them", async () => {
    const { askText } = await import("@/server/ai");
    replies = [message([], "refusal")]; await expect(askText("s", [{ role: "user", content: "q" }])).rejects.toMatchObject({ status: 422 });
    replies = [message([{ type: "text", text: "half" }], "max_tokens")]; await expect(askText("s", [{ role: "user", content: "q" }])).rejects.toMatchObject({ status: 502 });
  });
  it("runs only the functions it was given", async () => {
    const { askWithTools } = await import("@/server/ai"), { betaZodTool } = await import("@anthropic-ai/sdk/helpers/beta/zod");
    const run = vi.fn(async () => "spend: 42");
    received = []; replies = [message([{ type: "tool_use", id: "t1", name: "spend", input: { days: 7 } }], "tool_use"), message([{ type: "text", text: "You spent 42." }])];
    expect(await askWithTools("s", [{ role: "user", content: "q" }], [betaZodTool({ name: "spend", description: "d", inputSchema: z.object({ days: z.number() }), run })])).toBe("You spent 42.");
    expect(run).toHaveBeenCalledOnce();
    expect(JSON.stringify(received[1]!.body)).toContain("spend: 42");
  });
  it("the coaching schema covers all nine categories", () => expect(Object.keys(CATEGORIES)).toHaveLength(9));
});
