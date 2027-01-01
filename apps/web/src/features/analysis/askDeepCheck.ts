import type { DeepResult } from "@briefready/nlp-engine";
import type { Message } from "@briefready/shared";
import type { Project } from "@/store";

export const readBy = (p: Project) => p.messages.filter((m) => m.kind !== "change_request" && !p.archivedMessageIds.includes(m.id));

/** Long or mixed messages, and results with many doubts, are where a second reading helps. */
export function worthIt(p: Project) {
  const text = readBy(p).map((m) => m.text).join("\n");
  const found = p.requirements.filter((r) => r.quote);
  return text.length > 600 || found.length > 12 || found.filter((r) => r.needsReview).length >= 2 || (text.trim().length > 80 && found.length < 2);
}

/** The client's own words that our check could not settle. At most three, to keep the sentence short. */
export const unclearWords = (p: Project) => [...new Set(p.requirements.filter((r) => r.status === "unclear" && r.quote && r.detectedBy !== "llm").map((r) => r.quote!))]
  .slice(0, 3).map((q) => `“${q.length > 40 ? `${q.slice(0, 39)}…` : q}”`);

/** Our own check is not enough when something is unclear or when it found very little. */
export const needsAi = (p: Project) => unclearWords(p).length > 0 || worthIt(p);

export class DeepCheckError extends Error {
  /** busy: the free limit is used up for the moment, so trying again later can work. */
  readonly busy: boolean;
  constructor(message: string, busy = false) { super(message); this.busy = busy; }
}

/** Sends the messages to our own server. Throws an Error with a message that can be shown to the user. */
export async function askDeepCheck(messages: Message[], projectType: string): Promise<DeepResult> {
  let response: Response;
  try {
    response = await fetch("/api/deep-check", {
      method: "POST", headers: { "content-type": "application/json" }, signal: AbortSignal.timeout(32000),
      body: JSON.stringify({ projectType, messages: messages.map(({ id, text }) => ({ id, text })) }),
    });
  } catch (e) {
    throw new Error((e as Error).name === "TimeoutError" ? "The AI service took too long." : "The Deep Check could not be reached. Check your internet connection.");
  }
  const body = await response.json().catch(() => null) as (DeepResult & { error?: unknown }) | null;
  if (response.ok && body && [body.requirements, body.ambiguities, body.contradictions].every(Array.isArray)) return body;
  throw new DeepCheckError(typeof body?.error === "string" ? body.error : "Deep Check is not available here.", response.status === 429);
}
