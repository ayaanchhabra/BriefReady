import { analyze } from "@briefready/nlp-engine";
import { beforeEach, expect, test } from "vitest";
import { POST } from "../../../api/deep-check";
import { buildBrief } from "../src/features/brief/buildBrief";
import { draftMessage } from "../src/features/brief/messages";
import { encode, questionsFor, readHash } from "../src/features/checkin/link";
import { buildScenarios } from "../src/features/expectations/scenarios";
import { configureStore, openQuestions, readiness, useBrief } from "../src/store";

configureStore({ analyze });
const s = () => useBrief.getState(), p = () => s().project!;
const BAKERY = "Need a modern website for my bakery. It should have a menu page and a contact form. I'll send the photos. Need it ASAP.";
const of = (c: string) => p().requirements.find((r) => r.category === c);
const section = (key: string) => buildBrief(p()).sections.find((x) => x.key === key)!.items.map((i) => i.text);
const question = (re: RegExp) => openQuestions(p()).find((q) => re.test(q.text))!;
const answer = (re: RegExp, text: string) => s().importClientAnswers([{ questionId: question(re).id, answer: text }]);
const conflicts = () => p().contradictions.filter((c) => c.state === "open").map((c) => [c.evidenceA.quote, c.evidenceB.quote]);

beforeEach(() => s().startProject(BAKERY));

test("a later reply cannot silently lose against a check-in answer", () => {
  answer(/How many pages/, "5");
  s().addReply("We need 8 pages.");
  expect(of("page_count")!.quote).toBe("5");
  expect(conflicts()).toEqual([["5", "8 pages"]]);
  s().resolveContradiction(p().contradictions[0].id, "later");
  expect(of("page_count")!.quote).toBe("8 pages");
  s().addReply("Thanks, that is all.");
  expect(of("page_count")!.quote).toBe("8 pages");
});

test("a later reply cannot silently lose against approved wording", () => {
  const id = of("revision_limit")!.id;
  s().recordAnswer(id, "freelancer", "Two rounds");
  s().recordAnswer(id, "client", "Two rounds");
  s().approveDecision(id, "freelancer");
  s().approveDecision(id, "client");
  s().addReply("We want 5 revisions.");
  expect(conflicts()).toEqual([["Two rounds", "5 revisions"]]);
  s().addReply("Any news?");
  expect(p().history.filter((h) => h.type === "conflict")).toHaveLength(1);
  s().resolveContradiction(p().contradictions[0].id, "earlier");
  expect(section("scope").join()).toContain("Two rounds");
});

test("an accepted scope change is not silently replaced", () => {
  s().startProject("Need a website with a menu page.");
  s().agreeScope();
  s().checkScopeChange("Budget is 40k");
  s().setScopeChange(p().scopeChanges[0].id, "accepted");
  s().addReply("Budget is 60k");
  expect(of("budget")!.quote).toBe("Budget is 40k");
  expect(conflicts()).toEqual([["Budget is 40k", "Budget is 60k"]]);
});

test("repeating a point adds nothing", () => {
  const before = readiness(p()).score, count = p().requirements.length;
  for (let i = 0; i < 3; i++) s().addReply("Yes, the contact form and the menu page.");
  expect(p().requirements).toHaveLength(count);
  expect(readiness(p()).score).toBe(before);
});

test("answers that are no answer are not saved", () => {
  for (const x of ["-5", "0", "2.5", "I don't know", "not sure yet", "lots"]) answer(/How many pages/, x);
  for (const x of ["2020-01-01", "2027-02-31", "20275-01-01"]) answer(/exact delivery/, x);
  expect(of("page_count")!.status).toBe("missing");
  expect(of("deadline")!.quote).toBe("ASAP");
  expect(p().messages).toHaveLength(1);
  answer(/rounds of changes/, "0");
  expect(of("revision_limit")).toMatchObject({ status: "confirmed", quote: "0" });
});

test("No to a guessed date asks for the real one, and a reply settles it", () => {
  s().startProject("Design a poster for the event on 5 March");
  expect(question(/the delivery date/).type).toBe("yes_no");
  answer(/the delivery date/, "No");
  expect(section("deadline")).toEqual([]);
  expect(question(/exact delivery date/)).toMatchObject({ type: "date", state: "open" });
  s().addReply("We need it by 1 March.");
  expect(of("deadline")).toMatchObject({ status: "confirmed", quote: "1 March" });
  s().startProject("Design a poster for the event on 5 March");
  answer(/the delivery date/, "Yes");
  expect(section("deadline")).toEqual(["On 5 March"]);
});

test("ASAP cannot be marked as a confirmed deadline", () => {
  s().correctRequirement(of("deadline")!.id, { status: "confirmed" });
  expect(of("deadline")!.status).toBe("unclear");
});

test("a page count that does not fit the list keeps the pages", () => {
  const pages = () => p().requirements.filter((r) => r.category === "page").map((r) => r.status);
  s().startProject("website 5 pages: home, about, contact");
  s().resolveContradiction(p().contradictions[0].id, "earlier");
  expect(pages()).toEqual(["confirmed", "confirmed", "confirmed"]);
  expect(question(/Which other pages/)).toBeTruthy();
  s().startProject("website 5 pages: home, about, contact");
  s().resolveContradiction(p().contradictions[0].id, "later");
  expect(of("page_count")).toMatchObject({ status: "confirmed", title: "Page count: 3 pages" });
  s().addReply("Thanks.");
  expect(of("page_count")).toMatchObject({ status: "confirmed", title: "Page count: 3 pages" });
});

test("another kind of project drops its own answers and keeps shared ones", () => {
  s().startProject("Need a website for my shop.");
  answer(/How many pages/, "5");
  answer(/exact delivery/, "2090-03-20");
  s().setProjectType("video_editing");
  expect(of("page_count")).toBeUndefined();
  expect(of("deadline")).toMatchObject({ status: "confirmed", quote: "2090-03-20" });
  s().setProjectType("website");
  expect(of("page_count")).toMatchObject({ status: "confirmed", quote: "5" });
});

test("scope: removals, thanks and mixed requests", () => {
  s().startProject("Need a website with a contact form and online payments.");
  s().agreeScope();
  const check = (text: string) => { const n = p().scopeChanges.length; s().checkScopeChange(text); return p().scopeChanges.slice(n).map((c) => c.type); };
  expect(check("Please drop the contact form")).toEqual(["removed"]);
  expect(check("Scrap online payments")).toEqual(["removed"]);
  expect(check("Don't forget the contact form")).toEqual(["included"]);
  expect(check("Everything looks good, thanks!")).toEqual([]);
  expect(check("Add live chat, a blog and WhatsApp button")).toEqual(["new", "new", "new"]);
});

test("a restored version lets you decide a change again", () => {
  s().startProject("Need a website with a menu page.");
  s().agreeScope();
  s().checkScopeChange("Please add a gallery page.");
  const id = p().scopeChanges[0].id, gallery = () => p().requirements.some((r) => /gallery/i.test(r.title));
  s().setScopeChange(id, "accepted");
  const withGallery = p().versions.at(-1)!.number;
  s().restoreVersion(1);
  expect([gallery(), p().scopeChanges[0].state]).toEqual([false, "pending"]);
  s().restoreVersion(withGallery);
  expect([gallery(), p().scopeChanges[0].state]).toEqual([true, "accepted"]);
});

test("many versions stay small, and the first and agreed ones are kept", () => {
  s().startProject(BAKERY.repeat(40));
  s().agreeScope();
  for (let i = 0; i < 60; i++) s().saveVersion("v" + i);
  expect(JSON.stringify(p()).length).toBeLessThan(4_000_000);
  expect(p().versions[0].number).toBe(1);
  expect(p().versions.some((v) => v.number === p().agreed!.version)).toBe(true);
});

test("words that led to nothing can become a point, and it stays", () => {
  const text = "Need a website. Loyalty stamps for regulars.";
  s().startProject(text);
  const start = text.indexOf("Loyalty");
  s().addFromWords(p().messages[0].id, start, text.length - 1);
  s().addReply("We need 5 pages.");
  expect(p().requirements.find((r) => r.id.startsWith("picked:"))).toMatchObject({ status: "unclear", quote: "Loyalty stamps for regulars" });
});

test("the last change can be taken back only while nothing else changed", () => {
  const before = p();
  s().removeRequirement(of("feature")!.id);
  const after = p();
  expect(s().takeBack(before, after)).toBe(true);
  expect(p()).toBe(before);
  s().addReply("Hello");
  expect(s().takeBack(before, after)).toBe(false);
});

test("deadline choices are dates, and a handover does not threaten to pause", () => {
  expect(buildScenarios(p()).find((x) => /delivery date/.test(x.prompt))!.options.every((o) => /^\d{1,2} \w+ \d{4}$/.test(o))).toBe(true);
  expect(draftMessage(p(), "handover", "firm")).not.toMatch(/pause/);
  expect(draftMessage(p(), "clarify", "firm")).toMatch(/pause/);
});

test("a check-in link always opens", () => {
  const many = Array.from({ length: 60 }, (_, i) => ({ id: "q" + i, text: "x".repeat(900), type: "text" as const }));
  expect(readHash("#q=" + encode(questionsFor(many))).kind).toBe("ask");
  expect(readHash("#q=" + encode([])).kind).toBe("bad");
});

test("Deep Check answers only its own website", async () => {
  const ask = (headers: Record<string, string>) => POST(new Request("https://brief.app/api/deep-check", { method: "POST", body: '{"messages":[{"id":"a","text":"hi"}]}', headers: { host: "brief.app", ...headers } })).then((r) => r.status);
  expect(await ask({})).toBe(403);
  expect(await ask({ origin: "https://evil.com" })).toBe(403);
  expect(await ask({ origin: "https://brief.app" })).toBe(503); // no key in tests, so it got past the gate
});
