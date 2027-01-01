import type { Message, Requirement } from "@briefready/types";
import { expect, test } from "vitest";
import { analyze, merge, type DeepResult } from "../src";

const say = (text: string): Message[] => [{ id: "m1", kind: "original", order: 0, text, createdAt: "2026-12-31T10:00:00Z" }];
const ai = (text: string, quote: string | null, o: Partial<Requirement> = {}): Requirement => {
  const start = quote === null ? null : text.indexOf(quote);
  return { id: "llm:" + quote, title: quote ?? "x", category: "feature", status: "confirmed", description: "", quote, messageId: quote === null ? null : "m1", start, end: start === null ? null : start + quote!.length,
    clarificationQuestion: null, priority: "important", relatedIds: [], detectedBy: "llm", needsReview: false, ...o };
};
const deep = (...requirements: Requirement[]): DeepResult => ({ requirements, ambiguities: [], questions: [], contradictions: [] });
const run = (text: string, d: DeepResult, corrections = {}) => merge(analyze(say(text)), d, corrections, say(text)).requirements;

test("an invented quote is dropped", () => {
  const text = "Need a website with a menu page.";
  expect(run(text, deep(ai(text, "live chat")))).toEqual(analyze(say(text)).requirements);
});

test("something only the AI found waits for a person", () => {
  const text = "Need a website with a menu page. Also delivery tracking.";
  expect(run(text, deep(ai(text, "delivery tracking"))).find((r) => r.quote === "delivery tracking")).toMatchObject({ status: "unclear", needsReview: true, detectedBy: "llm" });
});

test("a disagreement makes the point unclear", () => {
  const text = "Need a website with a contact form.";
  expect(run(text, deep(ai(text, "contact form", { status: "unclear" }))).find((r) => r.quote === "contact form")).toMatchObject({ status: "unclear", needsReview: true });
  expect(run(text, deep(ai(text, "contact form"))).find((r) => r.quote === "contact form")).toMatchObject({ status: "confirmed", needsReview: false });
});

test("the AI cannot remove an exclusion", () => {
  const text = "Need a website. No online payments.";
  const before = analyze(say(text)).requirements.filter((r) => r.category === "exclusion");
  expect(before).toHaveLength(1);
  const after = run(text, deep(ai(text, "online payments"), ai(text, "No online payments", { category: "feature", status: "unclear" })));
  expect(after.filter((r) => r.category === "exclusion")).toEqual(before);
  expect(after.filter((r) => r.category === "feature" && /payment/.test(r.quote ?? ""))).toEqual([]);
});

test("the user's correction wins over both", () => {
  const text = "Need a website with a contact form.";
  const id = analyze(say(text)).requirements.find((r) => r.quote === "contact form")!.id;
  expect(run(text, deep(ai(text, "contact form", { status: "unclear" })), { [id]: { status: "confirmed", needsReview: false, detectedBy: "user" } }).find((r) => r.id === id)).toMatchObject({ status: "confirmed", detectedBy: "user" });
});

test("missing points are added only when nothing covers them", () => {
  const text = "Need a website.";
  const more = ai(text, null, { id: "llm:a", title: "Languages", category: "other", status: "missing", clarificationQuestion: "Which languages?" });
  const again = ai(text, null, { id: "llm:b", title: "Launch date", category: "deadline", status: "missing", clarificationQuestion: "When?" });
  const got = merge(analyze(say(text)), deep(more, again), {}, say(text));
  expect(got.requirements.filter((r) => r.detectedBy === "llm").map((r) => r.title)).toEqual(["Languages"]);
  expect(got.questions.some((q) => q.text === "Which languages?")).toBe(true);
  expect(got.mode).toBe("hybrid");
});

test("for a word both find unclear, the AI's meanings are added to ours", () => {
  const messages = [{ id: "m1", kind: "original" as const, order: 0, text: "Need a modern website.", createdAt: "" }];
  const local = analyze(messages);
  const ours = local.ambiguities.find((a) => a.phrase === "modern")!;
  const word = local.requirements.find((r) => r.id === ours.requirementId)!;
  const note = { ...ours, requirementId: "llm:1", interpretations: ["Looks like a tech start-up"] };
  const merged = merge(local, { ...deep({ ...word, id: "llm:1", detectedBy: "llm" }), ambiguities: [note] }, {}, messages);
  const now = merged.ambiguities.find((a) => a.requirementId === word.id)!;
  expect(now.interpretations).toEqual([...ours.interpretations, "Looks like a tech start-up"]);
  expect(now.reason).toBe(ours.reason);
});
