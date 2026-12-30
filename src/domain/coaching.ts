import { z } from "zod";

export const CATEGORIES = {
  introduction: "Introduction", discovery: "Discovery questions", needs: "Understanding of needs", objections: "Objection handling",
  presentation: "Service presentation", clarity: "Clarity", persuasiveness: "Persuasiveness", closing: "Closing technique", playbook: "Playbook adherence",
} as const;
export type Category = keyof typeof CATEGORIES;
const keys = Object.keys(CATEGORIES) as [Category, ...Category[]];

/** What Claude must return. The same schema constrains the API call and validates the reply. */
export const assessmentSchema = z.object({
  summary: z.string().describe("Two or three sentences on how the call went"),
  categories: z.array(z.object({
    category: z.enum(keys), score: z.number().int().min(0).max(100),
    rationale: z.string().describe("Why this score, in one or two sentences"),
    evidence: z.string().nullable().describe("A short exact quote from the transcript, or null if the behaviour is absent"),
  })),
  strengths: z.array(z.string()), missed_opportunities: z.array(z.string()),
  objections: z.array(z.object({ objection: z.string(), handled: z.enum(["well", "partly", "poorly"]), better_response: z.string() })),
  improvements: z.array(z.string()), follow_ups: z.array(z.string()), coaching_feedback: z.string().describe("Direct, kind feedback addressed to the closer"),
});
export type Assessment = z.infer<typeof assessmentSchema>;

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** Rules a JSON schema cannot express: every category once, and quotes that really occur in the call. */
export function validateAssessment(raw: unknown, transcript: string): Assessment {
  const a = assessmentSchema.parse(raw);
  const seen = new Set(a.categories.map((c) => c.category));
  if (seen.size !== keys.length || a.categories.length !== keys.length) throw new Error("Assessment must score every category exactly once");
  const haystack = norm(transcript);
  return { ...a, categories: keys.map((k) => {
    const c = a.categories.find((x) => x.category === k)!;
    return { ...c, evidence: c.evidence && haystack.includes(norm(c.evidence)) ? c.evidence : null };
  }) };
}
/** Computed here rather than asked of the model, so it always matches the category scores. */
export const overallScore = (a: Assessment) => Math.round(a.categories.reduce((s, c) => s + c.score, 0) / a.categories.length);

export interface Turn { speaker: string; text: string }
export function parseTurns(transcript: string): Turn[] {
  const turns: Turn[] = [];
  for (const line of transcript.split(/\r?\n/)) {
    const m = /^\s*(?:[\[(]?\d{1,2}:\d{2}(?::\d{2})?[\])]?\s*)?([\p{L}][\p{L} .'()-]{0,40}):\s*(.+)$/u.exec(line);
    if (m) turns.push({ speaker: m[1]!.trim(), text: m[2]!.trim() });
    else if (turns.length && line.trim()) turns.at(-1)!.text += " " + line.trim();
  }
  return turns;
}
const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

/** Counted, not judged. Null when speakers cannot be told apart. */
export function measureCall(transcript: string, closerName: string) {
  const turns = parseTurns(transcript), first = closerName.split(" ")[0]!.toLowerCase();
  const speakers = [...new Set(turns.map((t) => t.speaker))];
  const closer = speakers.find((s) => s.toLowerCase().startsWith(first)) ?? speakers.find((s) => /closer|sales|rep|agent/i.test(s)) ?? null;
  const mine = turns.filter((t) => t.speaker === closer), total = turns.reduce((s, t) => s + words(t.text), 0);
  return {
    words: words(transcript), turns: turns.length, closer_speaker: closer,
    talk_ratio: closer && total && speakers.length > 1 ? mine.reduce((s, t) => s + words(t.text), 0) / total : null,
    questions_asked: closer ? mine.reduce((s, t) => s + (t.text.match(/\?/g)?.length ?? 0), 0) : null,
    longest_monologue_words: closer ? Math.max(0, ...mine.map((t) => words(t.text))) : null,
  };
}
export type Measurements = ReturnType<typeof measureCall>;

/**
 * Stand-in when Claude is not configured: keyword checks with fixed scores.
 * It is a checklist, not a judgement, and the UI labels it as such.
 */
export function demoAssessment(transcript: string, m: Measurements): Assessment {
  const turns = parseTurns(transcript), mine = m.closer_speaker ? turns.filter((t) => t.speaker === m.closer_speaker) : turns;
  const theirs = m.closer_speaker ? turns.filter((t) => t.speaker !== m.closer_speaker) : [];
  const find = (list: Turn[], re: RegExp) => list.find((t) => re.test(t.text))?.text.slice(0, 220) ?? null;
  const intro = find(mine.slice(0, 3), /\b(my name|this is|i'm|calling from|thanks for|agenda)\b/i);
  const discovery = mine.filter((t) => /\b(what|how|why|which|tell me|walk me)\b[^?]*\?/i.test(t.text));
  const recap = find(mine, /\b(so what i('m| am) hearing|sounds like|if i understand|to recap|you mentioned)\b/i);
  const objections = theirs.filter((t) => /\b(expensive|budget|too much|think about it|not sure|another agency|burned|no time|contract|guarantee|partner)\b/i.test(t.text));
  const empathy = find(mine, /\b(understand|makes sense|fair (point|question|concern)|appreciate)\b/i);
  const proof = find(mine, /\b(case study|client|example|result|on average|similar)\b/i);
  const close = find(mine, /\b(next step|proposal|calendar|book|tuesday|wednesday|thursday|friday|monday|sign|get started|move forward)\b/i);
  const has = (x: unknown, yes = 78, no = 42) => (x ? yes : no);
  const ask = Math.min(90, 35 + discovery.length * 11), talk = m.talk_ratio;
  const clarity = m.longest_monologue_words === null ? 60 : m.longest_monologue_words > 150 ? 48 : m.longest_monologue_words > 90 ? 64 : 80;
  const row = (category: Category, score: number, rationale: string, evidence: string | null = null) => ({ category, score, rationale, evidence });
  const c = [
    row("introduction", has(intro), intro ? "An opening line with a name, thanks or agenda was found." : "No clear opening line was found in the first turns.", intro),
    row("discovery", ask, `${discovery.length} open questions detected.`, discovery[0]?.text.slice(0, 220) ?? null),
    row("needs", has(recap, 80, 50), recap ? "The closer played the customer's situation back." : "No recap of the customer's situation was detected.", recap),
    row("objections", objections.length ? has(empathy, 72, 45) : 60, objections.length ? `${objections.length} possible objections detected.` : "No objection wording was detected.", empathy),
    row("presentation", has(proof, 74, 48), proof ? "Proof or an example was mentioned." : "No proof or example was detected.", proof),
    row("clarity", clarity, m.longest_monologue_words === null ? "Speakers could not be told apart." : `Longest uninterrupted turn: ${m.longest_monologue_words} words.`),
    row("persuasiveness", Math.round((has(proof, 74, 48) + has(empathy, 74, 50)) / 2), "Derived from proof and empathy wording."),
    row("closing", has(close, 78, 35), close ? "A concrete next step was mentioned." : "No concrete next step was detected.", close),
  ];
  c.push(row("playbook", Math.round(c.reduce((s, x) => s + x.score, 0) / c.length), "Average of the checklist items. Comparing with the written playbook needs Claude."));
  const weak = [...c].sort((a, b) => a.score - b.score).slice(0, 3), strong = c.filter((x) => x.score >= 72);
  return {
    summary: `Automatic checklist, not an AI judgement. ${discovery.length} open questions, ${objections.length} possible objections${talk !== null ? `, closer spoke ${Math.round(talk * 100)}% of the words` : ""}.`,
    categories: c, strengths: strong.map((x) => `${CATEGORIES[x.category]}: ${x.rationale}`),
    missed_opportunities: weak.filter((x) => x.score < 70).map((x) => `${CATEGORIES[x.category]}: ${x.rationale}`),
    objections: objections.slice(0, 4).map((o) => ({ objection: o.text.slice(0, 220), handled: empathy ? "partly" as const : "poorly" as const, better_response: "Acknowledge it, ask what is behind it, then answer with one relevant client result." })),
    improvements: weak.map((x) => `Work on ${CATEGORIES[x.category].toLowerCase()}`),
    follow_ups: [close ? "Confirm the agreed next step in writing" : "Contact the customer to agree a dated next step", ...(objections.length ? ["Send one case study that answers the main objection"] : [])],
    coaching_feedback: talk !== null && talk > 0.6 ? "You did most of the talking. Aim for the customer to speak at least half the time: ask, pause, then recap." : "Keep the balance you had, and end every call with a dated next step.",
  };
}
