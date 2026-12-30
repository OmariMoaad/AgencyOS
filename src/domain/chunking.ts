export interface Chunk { heading: string | null; content: string; page: number | null; start_seconds: number | null }
const MAX = 1200, OVERLAP = 150;

/** Splits on headings first, then paragraphs, then sentences, so a procedure stays in one piece when it fits. */
export function chunkText(text: string, page: number | null = null): Chunk[] {
  const chunks: Chunk[] = [];
  let trail: string[] = [];
  let body: string[] = [];
  const flush = () => {
    const heading = trail.filter(Boolean).join(" › ") || null;
    for (const content of pack(body.join("\n"))) chunks.push({ heading, content, page, start_seconds: null });
    body = [];
  };
  for (const line of text.replace(/\r\n?/g, "\n").split("\n")) {
    const h = /^(#{1,4})\s+(.+)$/.exec(line);
    if (h) { flush(); trail = trail.slice(0, h[1]!.length - 1); trail[h[1]!.length - 1] = h[2]!.trim(); }
    else body.push(line);
  }
  flush();
  return chunks;
}

function pack(text: string): string[] {
  const out: string[] = [];
  let current = "";
  const pieces = text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)
    .flatMap((p) => (p.length <= MAX ? [p] : (p.match(/[\s\S]{1,1000}(?:[.!?\n]\s*|\s|$)|[\s\S]{1,1000}/g) ?? [p]).map((s) => s.trim())));
  for (const piece of pieces) {
    if (current && current.length + piece.length + 2 > MAX) {
      out.push(current);
      const tail = current.slice(-OVERLAP);
      current = tail.length + piece.length < MAX ? tail.slice(tail.search(/\s/) + 1) + "\n\n" + piece : piece;
    } else current = current ? `${current}\n\n${piece}` : piece;
  }
  if (current) out.push(current);
  return out;
}

const STAMP = /^\s*[\[(]?(?:(\d{1,2}):)?(\d{1,2}):(\d{2})[\])]?\s*[-–:]?\s*/;

/** "[12:34] text" lines. Groups about a minute of speech per chunk and keeps where it starts. */
export function chunkTranscript(text: string): Chunk[] {
  const chunks: Chunk[] = [];
  let start: number | null = null, buffer = "";
  const flush = () => { if (buffer.trim()) chunks.push({ heading: null, content: buffer.trim(), page: null, start_seconds: start ?? 0 }); buffer = ""; start = null; };
  for (const line of text.split(/\r?\n/)) {
    const m = STAMP.exec(line);
    const at: number | null = m ? Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3]) : null;
    if (at !== null && start !== null && (at - start >= 60 || buffer.length > 900)) flush();
    if (at !== null && start === null) { if (buffer.trim()) flush(); start = at; }
    buffer += (m ? line.slice(m[0].length) : line) + "\n";
  }
  flush();
  return chunks;
}
export const hasTimestamps = (text: string) => text.split(/\r?\n/).some((l) => STAMP.test(l));
