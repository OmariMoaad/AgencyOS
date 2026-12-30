import type { IntegrationAdapter } from "./types";

/** Real delivery through a Slack incoming webhook. Slack answers 200 "ok" when it accepts the message. */
export const slackWebhook = (url: string): IntegrationAdapter => ({
  async pull({ alerts }) {
    const lines = alerts.slice(0, 20).map((a) => `• *${a.title}* (${a.severity})\n${a.message}`.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!));
    const res = await fetch(url, {
      method: "POST", headers: { "content-type": "application/json" }, signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({ text: lines.length ? `*AgencyOS: ${alerts.length} open alerts*\n${lines.join("\n")}` : "AgencyOS: no open alerts" }),
    });
    if (!res.ok) throw new Error(`Slack refused the message (${res.status})`);
    return { delivered: alerts.length, detail: `Posted ${alerts.length} alerts to Slack` };
  },
});
