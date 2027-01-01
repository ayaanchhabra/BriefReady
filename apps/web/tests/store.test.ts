import { analyze } from "@briefready/nlp-engine";
import { PROJECT_TYPE_GROUPS, PROJECT_TYPE_LABELS, type ProjectType } from "@briefready/shared";
import { beforeEach, expect, test } from "vitest";
import { buildBrief } from "../src/features/brief/buildBrief";
import { everythingText } from "../src/features/brief/exportText";
import { draftMessage, PURPOSES, type Purpose } from "../src/features/brief/messages";
import { buildDisputes } from "../src/features/disputes/templates";
import { buildScenarios } from "../src/features/expectations/scenarios";
import { configureStore, openQuestions, useBrief } from "../src/store";
import { findRisks } from "../src/store/logic/risks";

configureStore({ analyze });
const s = () => useBrief.getState();
const p = () => s().project!;
const byCategory = (c: string) => p().requirements.find((r) => r.category === c);
const section = (key: string) => buildBrief(p()).sections.find((x) => x.key === key)!.items.map((i) => i.text);
const BAKERY = "Need a modern website for my bakery. It should have a menu page and a contact form. I'll send the photos. Need it ASAP.";
const quotesHold = () => p().requirements.every((r) => r.quote === null || p().messages.find((m) => m.id === r.messageId)!.text.slice(r.start!, r.end!) === r.quote);

beforeEach(() => s().startProject(BAKERY));

test("a reply settles a missing point and closes its question", () => {
  expect(byCategory("page_count")!.status).toBe("missing");
  s().addReply("We need 5 pages. Launch by 20 March 2027.");
  expect(byCategory("page_count")).toMatchObject({ status: "confirmed", quote: "5 pages" });
  expect(byCategory("deadline")).toMatchObject({ status: "confirmed", quote: "20 March 2027" });
  expect(openQuestions(p()).some((q) => /how many pages/i.test(q.text))).toBe(false);
  expect(p().messages[0].text).toBe(BAKERY);
  expect(quotesHold()).toBe(true);
});

test("the user's correction survives a new analysis", () => {
  const form = p().requirements.find((r) => r.quote === "contact form")!;
  s().correctRequirement(form.id, { title: "Order form" });
  s().addReply("Also add a gallery page.");
  expect(p().requirements.find((r) => r.id === form.id)!.title).toBe("Order form");
  s().undoCorrection(form.id);
  expect(p().requirements.find((r) => r.id === form.id)!.title).toBe("Contact form");
});

test("text edited in the brief survives a reply", () => {
  const form = p().requirements.find((r) => r.quote === "contact form")!;
  s().editBriefText(form.id, "Contact form with name and phone");
  s().addManualItem("constraints", "Use the old logo");
  s().addReply("We need 5 pages.");
  expect(section("functionality")).toContain("Contact form with name and phone");
  expect(section("constraints")).toContain("Use the old logo");
});

test("a different later answer becomes a contradiction, not a silent change", () => {
  s().addReply("We need 5 pages.");
  s().addReply("We need 8 pages.");
  expect(byCategory("page_count")!.quote).toBe("5 pages");
  const open = p().contradictions.filter((c) => c.state === "open");
  expect(open).toHaveLength(1);
  expect(section("scope").join()).not.toContain("5 pages");
  s().resolveContradiction(open[0].id, "later");
  expect(byCategory("page_count")!.quote).toBe("8 pages");
  s().addReply("The contact form needs a phone number.");
  expect(byCategory("page_count")!.quote).toBe("8 pages");
});

test("an exclusion stays out of the brief's features, and asking for it later is a scope change", () => {
  s().startProject("Need a website with a menu page. No online payments.");
  expect(section("exclusions")).toHaveLength(1);
  expect(section("functionality").join()).not.toMatch(/payment/i);
  s().agreeScope();
  s().checkScopeChange("Please add online payments and a gallery page.");
  expect(p().scopeChanges.map((c) => c.type).sort()).toEqual(["new", "reversed_exclusion"]);
  expect(p().scopeChanges.every((c) => c.state === "pending")).toBe(true);
  expect(section("functionality").join()).not.toMatch(/payment/i);
  s().setScopeChange(p().scopeChanges.find((c) => c.type === "reversed_exclusion")!.id, "accepted");
  expect(section("exclusions")).toHaveLength(0);
  expect(section("functionality").join()).toMatch(/online payments/i);
});

test("editing a message flags points whose words are gone", () => {
  s().editMessageSource(p().messages[0].id, BAKERY.replace(" and a contact form", ""));
  expect(quotesHold()).toBe(true);
  expect(section("functionality").join()).not.toMatch(/contact form/i);
});

test("check-in answers are saved once, with proof, and “Unsure” is ignored", () => {
  const [a, b] = openQuestions(p());
  s().importClientAnswers([{ questionId: a.id, answer: "7" }, { questionId: b.id, answer: "Unsure" }, { questionId: "q:other-project", answer: "x" }]);
  expect(p().requirements.find((r) => r.id === a.requirementId)).toMatchObject({ status: "confirmed", quote: "7" });
  expect(p().requirements.find((r) => r.id === b.requirementId)!.status).not.toBe("confirmed");
  expect(quotesHold()).toBe(true);
  const count = p().messages.length;
  s().importClientAnswers([{ questionId: a.id, answer: "7" }]);
  expect(p().messages).toHaveLength(count);
});

test("a decision counts only after both sides approve the same words", () => {
  const r = byCategory("domain_hosting")!;
  s().recordAnswer(r.id, "freelancer", "The client");
  s().recordAnswer(r.id, "client", "The freelancer");
  expect(p().decisions[0].match).toBe("conflicting");
  s().setFinalWording(r.id, "The client buys and renews the hosting");
  s().approveDecision(r.id, "freelancer");
  expect(byCategory("domain_hosting")!.status).toBe("missing");
  s().approveDecision(r.id, "client");
  expect(byCategory("domain_hosting")).toMatchObject({ status: "confirmed", quote: null });
  s().addReply("We need 5 pages.");
  expect(byCategory("domain_hosting")!.description).toBe("The client buys and renews the hosting");
});

test("the approved look is saved, replaced and removed", () => {
  const look = [{ aspect: "colours", value: "Navy" }, { aspect: "typography", value: "Serif" }, { aspect: "layout", value: "Wide" }];
  s().setLook(look);
  expect(section("design").join()).toMatch(/Navy/);
  expect(p().requirements.find((r) => r.quote === "modern")!.status).toBe("confirmed");
  s().setLook([]);
  expect(section("design")).toEqual([]);
  expect(p().requirements.find((r) => r.quote === "modern")!.status).toBe("unclear");
});

test("sample projects stay marked as samples after a reply", () => {
  s().startProject(BAKERY, { sample: true });
  s().addReply("We need 5 pages.");
  expect(p().mode).toBe("sample");
});

test("private risk notes never reach the brief, exports or messages", () => {
  const risks = findRisks(p());
  expect(risks.length).toBeGreaterThan(0);
  const outside = [everythingText(p(), "text"), everythingText(p(), "markdown"), ...Object.keys(PURPOSES).map((x) => draftMessage(p(), x as Purpose, "email"))].join("\n");
  for (const r of risks) expect(outside).not.toContain(r.why);
});

test("an old version can be restored without losing messages", () => {
  s().addReply("We need 5 pages.");
  s().restoreVersion(1);
  expect(byCategory("page_count")!.status).toBe("missing");
  expect(p().messages).toHaveLength(2);
});

test("a Deep Check stays after a reply, waits for review, and keeps exclusions", () => {
  const text = "Need a website. No online payments. Also delivery tracking.";
  s().startProject(text);
  const id = p().messages[0].id;
  const ai = (quote: string) => ({ id: `llm:${quote}`, title: quote, category: "feature", status: "confirmed" as const, description: "", quote, messageId: id, start: text.indexOf(quote), end: text.indexOf(quote) + quote.length, clarificationQuestion: null, priority: "important" as const, relatedIds: [], detectedBy: "llm" as const, needsReview: false });
  s().addDeepCheck({ requirements: [ai("delivery tracking"), ai("online payments")], ambiguities: [], questions: [], contradictions: [] }, [id]);
  expect(p().mode).toBe("hybrid");
  const found = () => p().requirements.find((r) => r.quote === "delivery tracking")!;
  expect(found()).toMatchObject({ status: "unclear", needsReview: true });
  expect(section("exclusions")).toHaveLength(1);
  s().correctRequirement(found().id, { status: "confirmed" });
  s().addReply("We need 5 pages.");
  expect(found()).toMatchObject({ status: "confirmed", needsReview: false });
  expect(section("exclusions")).toHaveLength(1);
  expect(section("functionality").join()).not.toMatch(/payment/i);
});

test("taking out something that was still unclear is shown as a removal", () => {
  s().startProject("Need a website. Maybe online payments later.");
  s().agreeScope();
  s().checkScopeChange("No online payments.");
  expect(p().scopeChanges.map((c) => c.type)).toEqual(["removed"]);
});

test("removing the message resets the project, and it can be undone until a new one starts", () => {
  const before = p();
  s().resetProject();
  expect(s().project).toBeNull();
  s().undoReset();
  expect(s().project).toEqual(before);
  s().resetProject();
  s().startProject("Need a logo.");
  s().undoReset();
  expect(p().messages[0].text).toBe("Need a logo.");
  s().resetProject();
  s().clearAllData();
  expect(s().cleared).toBeNull();
});

test("a large project gets its own brief, risks and scope check", () => {
  s().startProject("Build a 200 bed hospital in Pune with a pharmacy. Finish within 4 years. You will select the machines.");
  const { sections } = buildBrief(p());
  expect(sections.find((x) => x.key === "freelancer")!.title).toBe("Project team responsibilities");
  expect(section("deadline")).toEqual(["Project length: within 4 years"]);
  expect(section("scope")).toEqual(expect.arrayContaining(["Beds: 200 bed", "Location: Pune"]));
  expect(everythingText(p(), "text")).not.toMatch(/freelancer/i);
  expect(findRisks(p()).some((r) => r.title === "Permits and approvals")).toBe(true);
  expect(buildDisputes(p()).map((d) => d.key)).toEqual(expect.arrayContaining(["approvals"]));
  s().agreeScope();
  s().checkScopeChange("We need 300 beds. Also build a warehouse.");
  expect(p().scopeChanges.map((c) => [c.newEvidence.quote, c.type])).toEqual([["300 beds", "modified"], ["warehouse", "needs_clarification"]]);
});

test("every kind of project works on every page", () => {
  for (const type of Object.keys(PROJECT_TYPE_LABELS) as ProjectType[]) {
    s().startProject("We need help with this. Budget is 5 lakh.", { projectType: type });
    expect(PROJECT_TYPE_GROUPS.flatMap(([, types]) => types).filter((t) => t === type), type).toHaveLength(1);
    expect(buildScenarios(p()).length, type).toBeGreaterThan(0);
    expect(buildDisputes(p()).length, type).toBeGreaterThan(1);
    expect(quotesHold()).toBe(true);
  }
});
