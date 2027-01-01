import type { Ambiguity, Contradiction, Evidence, Message, Priority, Question, Requirement } from "@briefready/types";

export type DeepResult = { requirements: Requirement[]; ambiguities: Ambiguity[]; questions: Question[]; contradictions: Contradiction[] };

const CATEGORIES = [
  "deliverable", "feature", "page", "page_count", "content", "design", "deadline", "budget", "objective", "acceptance",
  "client_responsibility", "freelancer_responsibility", "constraint", "exclusion", "revision_limit", "content_ownership",
  "domain_hosting", "maintenance", "mobile_responsive", "audience", "formats", "platforms", "duration",
  "timeline", "phases", "location", "approvals", "funding", "land", "data", "safety", "measure", "approver", "other",
];
const text = { type: "string" };
const list = { type: "array", items: text };
const obj = (properties: Record<string, unknown>) => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });

/** What the AI must return. It gives quotes only. This server finds the positions itself. */
export const SCHEMA = obj({
  items: { type: "array", items: obj({
    title: text, category: { type: "string", enum: CATEGORIES }, status: { type: "string", enum: ["confirmed", "unclear", "missing"] },
    message: { type: "integer" }, quote: text, meaning: text, question: text, priority: { type: "string", enum: ["dealbreaker", "important", "later"] },
    whyUnclear: text, interpretations: list, consequences: list,
  }) },
  contradictions: { type: "array", items: obj({ messageA: { type: "integer" }, quoteA: text, messageB: { type: "integer" }, quoteB: text, explanation: text }) },
});

const str = (v: unknown, max = 300) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const strings = (v: unknown) => (Array.isArray(v) ? v.map((x) => str(x, 200)).filter(Boolean).slice(0, 5) : []);
const rows = (v: unknown, max: number) => (Array.isArray(v) ? v.slice(0, max).filter((x): x is Record<string, unknown> => !!x && typeof x === "object") : []);
const slug = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 60);
const RANK = { dealbreaker: 0, important: 1, later: 2 };

/** Finds the exact words in the client's messages. Returns null for a quote that nobody wrote. */
function locate(quote: unknown, number: unknown, messages: Message[]): Evidence | null {
  const wanted = typeof quote === "string" ? quote.trim() : "";
  if (!wanted) return null;
  const named = messages[Number(number) - 1];
  for (const m of named ? [named, ...messages.filter((x) => x !== named)] : messages) {
    const start = m.text.indexOf(wanted);
    if (start >= 0) return { messageId: m.id, start, end: start + wanted.length, quote: wanted };
  }
  return null;
}

/** Turns the model's answer into our own shape. Returns null when the answer does not have the agreed shape. */
export function toResult(raw: unknown, messages: Message[]): DeepResult | null {
  const data = raw as { items?: unknown; contradictions?: unknown } | null;
  if (!data || !Array.isArray(data.items)) return null;
  const requirements: Requirement[] = [], ambiguities: Ambiguity[] = [], contradictions: Contradiction[] = [];

  for (const x of rows(data.items, 40)) {
    const title = str(x.title, 80), category = CATEGORIES.includes(x.category as string) ? (x.category as string) : "other";
    if (!title) continue;
    const priority: Priority = x.priority === "dealbreaker" || x.priority === "later" ? x.priority : "important";
    const common = { title, category, priority, clarificationQuestion: str(x.question) || null, relatedIds: [], detectedBy: "llm" as const };
    if (x.status === "missing") {
      const id = "llm:" + category + ":" + slug(title);
      if (common.clarificationQuestion && !requirements.some((r) => r.id === id))
        requirements.push({ ...common, id, status: "missing", description: title, quote: null, messageId: null, start: null, end: null, needsReview: false });
      continue;
    }
    const at = locate(x.quote, x.message, messages);
    if (!at) continue;
    const id = "llm:" + at.messageId + ":" + category + ":" + slug(at.quote);
    if (requirements.some((r) => r.id === id)) continue;
    const unclear = x.status !== "confirmed";
    requirements.push({ ...common, ...at, id, status: unclear ? "unclear" : "confirmed", description: str(x.meaning) || title, needsReview: false });
    if (unclear) ambiguities.push({
      requirementId: id, phrase: at.quote, reason: str(x.whyUnclear) || "It can be read in more than one way.", interpretations: strings(x.interpretations),
      consequences: strings(x.consequences), relatedDecisions: [], questions: common.clarificationQuestion ? [common.clarificationQuestion] : [],
    });
  }
  for (const x of rows(data.contradictions, 10)) {
    const a = locate(x.quoteA, x.messageA, messages), b = locate(x.quoteB, x.messageB, messages);
    if (!a || !b || (a.messageId === b.messageId && a.start < b.end && b.start < a.end)) continue;
    const place = (e: Evidence) => (messages.findIndex((m) => m.id === e.messageId)) * 1e6 + e.start;
    const [first, second] = place(a) <= place(b) ? [a, b] : [b, a];
    contradictions.push({ id: "c:" + first.messageId + "@" + first.start + ":" + second.messageId + "@" + second.start, evidenceA: first, evidenceB: second, explanation: str(x.explanation) || "These two statements do not fit together.", state: "open" });
  }
  const questions = requirements
    .filter((r) => r.status !== "confirmed" && r.clarificationQuestion)
    .sort((a, b) => RANK[a.priority] - RANK[b.priority])
    .map((r, order): Question => ({ id: "q:" + r.id, requirementId: r.id, text: r.clarificationQuestion!, type: "text", priority: r.priority, order, state: "open" }));
  return { requirements, ambiguities, questions, contradictions };
}
