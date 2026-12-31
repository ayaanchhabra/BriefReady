import type { AnalysisResult, Message, ProjectType } from "@briefready/shared";
import { contradictions } from "./contradictions";
import { findVague } from "./lexicon";
import { detectType, missing } from "./rubrics";
import { extract } from "./rules";
import { verifyEvidence } from "./verify";

const RANK = { dealbreaker: 0, important: 1, later: 2 };

export function analyze(messages: Message[], options: { projectType?: ProjectType } = {}): AnalysisResult {
  const text = messages.map((m) => m.text).join("\n");
  const projectType = options.projectType ?? detectType(text);
  const found = verifyEvidence(messages.flatMap(extract), messages);
  const requirements = text.trim() ? [...found, ...missing(projectType, text)] : [];
  const hasDate = found.some((r) => r.category === "deadline" && r.status === "confirmed");

  const questions = requirements
    .filter((r) => r.status !== "confirmed" && r.clarificationQuestion && !(hasDate && r.category === "deadline"))
    .sort((a, b) => RANK[a.priority] - RANK[b.priority])
    .slice(0, 5)
    .map((r, i) => ({
      id: "q:" + r.id, requirementId: r.id, text: r.clarificationQuestion!,
      type: r.category === "deadline" ? "date" as const : "text" as const,
      priority: r.priority, order: i + 1, state: "open" as const,
    }));

  const ambiguities = found.flatMap((r) => {
    const hit = r.quote ? findVague(r.quote).find((h) => h.phrase === r.quote) : undefined;
    return hit ? [{
      requirementId: r.id, phrase: hit.phrase, reason: hit.entry.reason,
      interpretations: hit.entry.interpretations, consequences: hit.entry.consequences,
      relatedDecisions: hit.entry.decisions, questions: [hit.entry.question],
    }] : [];
  });

  return { projectType, mode: "quick", requirements, ambiguities, questions, contradictions: contradictions(messages, found) };
}
