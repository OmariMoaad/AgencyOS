import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
import { AppError } from "./http";

export const MODEL = process.env.ANTHROPIC_MODEL || "claude-opus-5-6";
/** Without a credential every AI feature falls back to a labelled demo answer. */
export const aiEnabled = () => process.env.AI_MODE !== "demo" && Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN || process.env.AI_MODE === "live");

let client: Anthropic | undefined;
const claude = () => (client ??= new Anthropic());
const shared = { model: MODEL, max_tokens: 16_000 } as const;
// If a safety classifier declines, the API retries on the recommended model in the same call.
const fallback = { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" } as const;

function check(stop: string | null) {
  if (stop === "refusal") throw new AppError(422, "Claude declined to answer this request");
  if (stop !== "end_turn") throw new AppError(502, "Claude did not finish its answer. Please try again.");
}
async function guard<T>(run: () => Promise<T>): Promise<T> {
  try { return await run(); } catch (e) {
    if (e instanceof AppError) throw e;
    if (e instanceof Anthropic.AuthenticationError) throw new AppError(502, "The Claude credential was rejected. Check ANTHROPIC_API_KEY.");
    if (e instanceof Anthropic.RateLimitError) throw new AppError(429, "Claude is busy. Try again in a minute.");
    if (e instanceof Anthropic.APIConnectionError) throw new AppError(502, "Claude could not be reached.");
    if (e instanceof Anthropic.APIError) { console.error(JSON.stringify({ level: "error", source: "claude", status: e.status, message: e.message })); throw new AppError(502, "Claude returned an error."); }
    throw e;
  }
}
const textOf = (content: Anthropic.Beta.Messages.BetaContentBlock[]) => content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("").trim();

export const askText = (system: string, messages: Anthropic.Beta.Messages.BetaMessageParam[]) => guard(async () => {
  const r = await claude().beta.messages.create({ ...shared, ...fallback, betas: [...fallback.betas], system, messages, output_config: { effort: "medium" } });
  check(r.stop_reason);
  return textOf(r.content);
});

export const askJson = <T>(schema: z.ZodType<T>, system: string, prompt: string) => guard(async () => {
  const r = await claude().beta.messages.parse({ ...shared, ...fallback, betas: [...fallback.betas], system, messages: [{ role: "user", content: prompt }], output_config: { effort: "high", format: betaZodOutputFormat(schema) } });
  check(r.stop_reason);
  if (!r.parsed_output) throw new AppError(502, "Claude returned no usable result. Please try again.");
  return r.parsed_output;
});

/** Lets Claude call only the functions it is given. It never sees SQL or the database. */
export const askWithTools = (system: string, messages: Anthropic.Beta.Messages.BetaMessageParam[], tools: Anthropic.Beta.Messages.BetaToolRunnerParams["tools"]) => guard(async () => {
  const r = await claude().beta.messages.toolRunner({ ...shared, ...fallback, betas: [...fallback.betas], system, messages, tools, max_iterations: 8, output_config: { effort: "medium" } });
  check(r.stop_reason);
  return textOf(r.content);
});
