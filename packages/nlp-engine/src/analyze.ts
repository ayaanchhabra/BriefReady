import type { AnalysisResult, Message, ProjectType, Question, Requirement } from "@briefready/types";
import { CLASSIFIER, type Classifier } from "./classifier";
import { contradictions } from "./contradictions";
import { findVague, VAGUE } from "./lexicon";
import { answerType, detectType, missing } from "./rubrics";
import { readable } from "./readable";
import { joinRepeats } from "./repeats";
import { extract } from "./rules";
import { verifyEvidence } from "./verify";

const RANK = { dealbreaker: 0, important: 1, later: 2 };
const byQuestion = new Map(VAGUE.map((v) => [v.question, { type: v.type, options: v.options }]));

/** True when "Yes" or "No" answers the question. "What is the exact deadline?" and "one phase or the whole project?" need words. */
export const isYesNo = (question: string) => /(?:^|[,.] )(?:do|does|did|is|are|was|should|must|will|can|could|has|have|would)\b[^.]*\?$/i.test(question) && !/\bor\b(?! not\b)[^\u201D]*\?$/i.test(question);

/** Every open question, most important first. Screens show about five at a time. */
export function questionsFor(requirements: Requirement[]): Question[] {
  const dated = requirements.some((r) => r.category === "deadline" && r.status === "confirmed");
  const asked = new Set<string>();
  return requirements
    .filter((r) => r.status !== "confirmed" && r.clarificationQuestion && !(dated && r.category === "deadline"))
    .filter((r) => !asked.has(r.clarificationQuestion!) && asked.add(r.clarificationQuestion!))
    .sort((a, b) => RANK[a.priority] - RANK[b.priority])
    .map((r, order) => {
      const text = r.clarificationQuestion!;
      const { type, options } = answerType(text) ?? byQuestion.get(text) ?? { type: r.quote && isYesNo(text) ? "yes_no" as const : "text" as const, options: undefined };
      return { id: "q:" + r.id, requirementId: r.id, text, type, ...(options ? { options } : {}), priority: r.priority, order, state: "open" };
    });
}

export function analyze(original: Message[], options: { projectType?: ProjectType; classifier?: Classifier | null } = {}): AnalysisResult {
  const messages = original.map((m) => (m.ours?.length ? { ...m, text: readable(m) } : m));
  const text = messages.map((m) => m.text).join("\n");
  const model = options.classifier === undefined ? CLASSIFIER : options.classifier;
  // The first look finds the type of project. The second one reads the message as that type.
  const projectType = options.projectType ?? detectType(text, messages.flatMap((m) => extract(m, null)));
  const found = joinRepeats(verifyEvidence(messages.flatMap((m) => extract(m, model, projectType)), messages));
  const requirements = text.trim() ? [...found, ...verifyEvidence(missing(projectType, messages, found), messages)] : [];

  const ambiguities = found.flatMap((r) => {
    const hit = r.status === "unclear" && r.quote ? findVague(r.quote).find((h) => h.phrase === r.quote) : undefined;
    return hit ? [{
      requirementId: r.id, phrase: hit.phrase, reason: hit.entry.reason,
      interpretations: hit.entry.interpretations, consequences: hit.entry.consequences,
      relatedDecisions: hit.entry.decisions, questions: [r.clarificationQuestion ?? hit.entry.question],
    }] : [];
  });

  return { projectType, mode: "quick", requirements, ambiguities, questions: questionsFor(requirements), contradictions: contradictions(messages, found) };
}
