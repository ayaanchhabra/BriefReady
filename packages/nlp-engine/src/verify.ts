import type { Message, Requirement } from "@briefready/shared";

export function verifyEvidence(requirements: Requirement[], messages: Message[]): Requirement[] {
  return requirements.map((r) => {
    if (r.quote === null && (r.status === "missing" || r.detectedBy === "user")) return r;
    const text = messages.find((m) => m.id === r.messageId)?.text;
    if (text !== undefined && r.quote && r.start !== null && r.end !== null && text.slice(r.start, r.end) === r.quote) return r;
    return { ...r, quote: null, messageId: null, start: null, end: null, status: "unclear", needsReview: true };
  });
}
