import type { Clause } from "./split";

const NEGATION = /\b(no|not|without|don['\u2019]?t|do not|nahi|nahin)\b(?! (?:more|less|later|longer|over) than)|^(?:please )?(?:avoid|skip|leave out|remove)\b/i;
const TRAILING_NO = /\bnahin?\b/i;
const CONDITION = /\b(if|agar)\b/i;
const HEDGE = /\b(maybe|might|perhaps|later(?! than)|not sure|possibly|shayad|someday|some day|in (?:the )?future|if possible|baad mein|don['\u2019]?t know)\b/i;
/** A part with one of these words is its own statement, so a "no" in another part does not reach it. */
const OWN_STATEMENT = /\b(need|needs|want|wants|require|requires|should|must|add|include|build|make|create|design|only|just|sirf|bas|with|by|within|budget|please|i|we|you|it|is|are|will|can|has|have|chah?iye|hai|hain|karna|banao|banana|bana)\b/i;
const FILLER = /\b(maybe|might|perhaps|later|not sure|possibly|shayad|don['\u2019]?t know|no|not|nahi|nahin|on|in|the|future|please|bhi|abhi|now|yet|right|hoga|filhaal)\b/gi;
/** Commas, the end of a "chahiye" statement, and a "no", a budget or a number that starts after other words. */
const EDGE = /,(?!\s*\d)|(?<=\bchah?iye)\s+(?=\S)|(?<=\S\s+\S+)\s+(?=(?:(?:no|without|don['\u2019]?t|do not)\s|budget\s|(?:with|by|within) \d))/gi;

type Kind = "stated" | "excluded" | "unsure";
export interface Scope extends Clause { kind: Kind; }

const bare = (text: string) => !/[\p{L}\p{N}]/u.test(text.replace(FILLER, ""));

/** Splits a clause only where a "no" or a "maybe" stops applying. */
export function scopes(clause: Clause): Scope[] {
  if (CONDITION.test(clause.text)) return [{ ...clause, kind: "unsure" }];

  const parts: Scope[] = [];
  const add = (from: number, to: number) => {
    const raw = clause.text.slice(from, to);
    const text = raw.trim();
    if (!text) return;
    const start = clause.start + from + raw.indexOf(text);
    const kind: Kind = HEDGE.test(text) ? "unsure" : NEGATION.test(text) ? "excluded" : "stated";
    parts.push({ text, start, end: start + text.length, kind });
  };
  let last = 0;
  for (const edge of clause.text.matchAll(EDGE)) { add(last, edge.index); last = edge.index + edge[0].length; }
  add(last, clause.text.length);

  const direct = parts.map((p) => p.kind);
  parts.forEach((part, i) => {
    const before = parts[i - 1];
    if (direct[i] === "stated") {
      if (!before || before.kind === "stated" || OWN_STATEMENT.test(part.text)) return;
      // "No login, payments": the list after "no" is excluded too. After "login nahi chahiye" it is not certain.
      part.kind = before.kind === "excluded" && TRAILING_NO.test(before.text) && !bare(part.text) ? "unsure" : before.kind;
      return;
    }
    if (!before || direct[i - 1] !== "stated") return;
    // "login, payment nahi chahiye" and "chat, maybe later" can be read both ways, so ask.
    if (bare(part.text)) before.kind = "unsure";
    else if (TRAILING_NO.test(part.text))
      for (let k = i - 1; k >= 0 && parts[k].kind === "stated" && !OWN_STATEMENT.test(parts[k].text); k--) parts[k].kind = "unsure";
  });

  const out: Scope[] = [];
  for (const part of parts) {
    const previous = out.at(-1);
    if (previous?.kind === part.kind) {
      previous.end = part.end;
      previous.text = clause.text.slice(previous.start - clause.start, part.end - clause.start);
    } else out.push({ ...part });
  }
  return out;
}
