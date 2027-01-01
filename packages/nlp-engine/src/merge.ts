import type { AnalysisResult, Ambiguity, Contradiction, Evidence, Message, Requirement } from "@briefready/types";
import { questionsFor } from "./analyze";
import { readable } from "./readable";

export type DeepResult = Pick<AnalysisResult, "requirements" | "ambiguities" | "questions" | "contradictions">;

/** The quote at its given place, or at the only other place it appears. Null when the client did not write it. */
function find(e: { messageId: string | null; start: number | null; end: number | null; quote: string | null }, messages: Message[]): Evidence | null {
  const message = messages.find((m) => m.id === e.messageId), text = message && readable(message); // Our own questions are not a quote.
  if (!text || !e.quote) return null;
  if (e.start !== null && e.end !== null && text.slice(e.start, e.end) === e.quote) return { messageId: e.messageId!, start: e.start, end: e.end, quote: e.quote };
  const start = text.indexOf(e.quote);
  return start >= 0 && text.indexOf(e.quote, start + 1) < 0 ? { messageId: e.messageId!, start, end: start + e.quote.length, quote: e.quote } : null;
}

/**
 * Adds a Deep Check to our own result.
 * - A quote that is not in the client's text is dropped.
 * - Something only the AI found is never confirmed by itself. It waits for a person.
 * - A word both find unclear keeps our own explanation, and the AI's possible meanings are added to it.
 * - When the two disagree, the point becomes unclear.
 * - An exclusion found by the rules always stays.
 * - The user's corrections win over both.
 */
export function merge(local: AnalysisResult, llm: DeepResult, corrections: Record<string, Partial<Requirement>>, messages: Message[]): AnalysisResult {
  const out = local.requirements.map((r) => ({ ...r }));
  const ambiguities: Ambiguity[] = [...local.ambiguities];
  const contradictions: Contradiction[] = [...local.contradictions];
  // A question about the date says nothing about the website itself, so it must not put the website in doubt.
  const ABOUT: [string[], RegExp][] = [
    [["deadline", "timeline", "start_date"], /\b(?:deadline|due|delivery date|launch date|finish date|by when|what date|which date|exact date|when (?:do|should|must|will|is))\b/i],
    [["budget", "funding"], /\b(?:budget|cost|price|spend)\b/i],
    [["page_count"], /\bhow many (?:pages|screens)\b/i],
    [["revision_limit"], /\b(?:revisions?|rounds of changes)\b/i],
    [["design", "tone"], /\b(?:style|look and feel|colou?rs?|fonts?)\b/i],
  ];
  const elsewhere = (question: string | null, category: string) => !!question && ABOUT.some(([kinds, words]) => !kinds.includes(category) && words.test(question));
  const alreadyAsked = (question: string | null) => !!question && ABOUT.some(([kinds, words]) => words.test(question) && out.some((r) => kinds.includes(r.category)));
  const doubt = (r: Requirement, question: string | null) => {
    r.status = "unclear";
    r.needsReview = true;
    r.clarificationQuestion ??= question ?? "What exactly do you mean by \u201C" + r.quote + "\u201D?";
  };

  // The AI sometimes uses another name for a question that our own list already asks.
  const TWIN: Record<string, string> = { platforms: "channels", channels: "platforms", deadline: "timeline", timeline: "deadline" };
  for (const found of llm.requirements) {
    if (found.status === "missing") {
      if (found.clarificationQuestion && !alreadyAsked(found.clarificationQuestion) && !out.some((r) => r.category === found.category || r.category === TWIN[found.category] || r.title.toLowerCase() === found.title.toLowerCase())) out.push({ ...found, quote: null, messageId: null, start: null, end: null, detectedBy: "llm" });
      continue;
    }
    const at = find(found, messages);
    if (!at) continue;
    const overlap = out.filter((r) => [r, ...(r.also ?? [])].some((e) => e.messageId === at.messageId && e.start! < at.end && e.end! > at.start));
    const notes = llm.ambiguities.find((a) => a.requirementId === found.id);

    if (!overlap.length) {
      // A decision that was missing is not repeated. The item with the client's words replaces it.
      const gap = out.findIndex((r) => r.status === "missing" && r.category === found.category);
      if (gap >= 0) out.splice(gap, 1);
      out.push({ ...found, ...at, detectedBy: "llm", status: "unclear", needsReview: true, clarificationQuestion: (elsewhere(found.clarificationQuestion, found.category) ? null : found.clarificationQuestion) ?? "Do you want this now: \u201C" + at.quote + "\u201D?" });
      if (notes) ambiguities.push(notes);
      continue;
    }
    const excluded = overlap.some((r) => r.category === "exclusion");
    if (excluded) continue;
    for (const r of overlap) {
      if (notes && r.status === "unclear" && found.status === "unclear") {
        const i = ambiguities.findIndex((a) => a.requirementId === r.id);
        if (i < 0) ambiguities.push({ ...notes, requirementId: r.id, phrase: r.quote! });
        else {
          const more = (ours: string[], theirs: string[]) => [...ours, ...theirs.filter((t) => !ours.some((o) => o.toLowerCase() === t.toLowerCase()))].slice(0, 6);
          ambiguities[i] = { ...ambiguities[i], interpretations: more(ambiguities[i].interpretations, notes.interpretations), consequences: more(ambiguities[i].consequences, notes.consequences) };
        }
      }
      const same = r.category === found.category;
      const opposite = found.category === "exclusion";
      if (!opposite && !(same && r.status !== found.status)) continue;
      // The client named the thing to be made. Open details do not make that unclear.
      if (!opposite && r.status === "confirmed" && (r.category === "deliverable" || elsewhere(found.clarificationQuestion, r.category))) continue;
      doubt(r, found.clarificationQuestion);
      if (notes && !ambiguities.some((a) => a.requirementId === r.id)) ambiguities.push({ ...notes, requirementId: r.id, phrase: r.quote! });
    }
  }
  for (const c of llm.contradictions) {
    const a = find(c.evidenceA, messages), b = find(c.evidenceB, messages);
    const touches = (x: Evidence, y: Evidence) => x.messageId === y.messageId && x.start < y.end && y.start < x.end;
    if (a && b && !contradictions.some((x) => (touches(x.evidenceA, a) && touches(x.evidenceB, b)) || (touches(x.evidenceA, b) && touches(x.evidenceB, a)))) contradictions.push({ ...c, evidenceA: a, evidenceB: b, state: "open" });
  }
  const requirements = out.map((r) => ({ ...r, ...corrections[r.id], id: r.id }));
  return { projectType: local.projectType, mode: "hybrid", requirements, ambiguities, questions: questionsFor(requirements), contradictions };
}
