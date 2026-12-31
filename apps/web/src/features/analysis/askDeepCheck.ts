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
  throw new Error(typeof body?.error === "string" ? body.error : "Deep Check is not available here.");
}
