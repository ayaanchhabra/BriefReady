import { analyze, unread } from "@briefready/nlp-engine";
import { expect, test } from "vitest";
import { configureStore, openQuestions, useBrief, withOurWords } from "../src/store";

configureStore({ analyze });
const s = () => useBrief.getState();
const p = () => s().project!;
/** The same list that the Analysis page shows under "Words we did not understand". */
const skipped = () => unread(p().messages, [...analyze(p().messages, { projectType: p().projectType }).requirements, ...p().requirements]).map((u) => u.quote);
const answer = (words: RegExp, text: string) => { const q = openQuestions(p()).find((x) => words.test(x.text))!; expect(q).toBeDefined(); s().importClientAnswers([{ questionId: q.id, answer: text }]); return q; };

test("answers logged on a question never show up as words we did not understand", () => {
  s().startProject("Need a modern website for my bakery with a contact form.");
  while (openQuestions(p()).length) {
    const q = openQuestions(p())[0], before = p().messages.length;
    s().importClientAnswers([{ questionId: q.id, answer: q.type === "number" ? "5" : q.type === "date" ? "2099-03-20" : q.type === "yes_no" ? "Yes" : q.options?.[0] ?? "Call the shop first" }]);
    expect(p().messages.length).toBe(before + 1);
    expect(skipped()).toEqual([]);
  }
});

test("our questions and choices do not become points when the next reply is read", () => {
  s().startProject("Need a modern website for my bakery.");
  answer(/which look/i, "Clean and simple");
  answer(/who writes the text/i, "The client");
  const before = p().requirements.length;
  s().addReply("Thanks!");
  expect(p().requirements).toHaveLength(before);
  expect(p().requirements.some((r) => r.quote === "simple")).toBe(false);
  expect(skipped()).toEqual([]);
});

test("a reply that repeats a known point is understood, and is not a second point", () => {
  s().startProject("Need a website with a contact form.");
  s().addReply("The website is for my shop. Website should have a gallery page.");
  const site = p().requirements.filter((r) => r.category === "deliverable");
  expect(site).toHaveLength(1);
  expect(site[0].also).toHaveLength(2);
  expect(skipped()).toEqual([]);
});

test("words that really were not understood are still listed", () => {
  s().startProject("Need a website.");
  s().addReply("The blorptangle goes near the fizzwidget.");
  expect(skipped()).toEqual(["The blorptangle goes near the fizzwidget"]);
});

test("a direct answer about money replaces every earlier amount", () => {
  s().startProject("Need a website. Budget is 50k, maybe 80k max.");
  answer(/most you want to spend/i, "70000");
  expect(p().requirements.filter((r) => r.category === "budget").map((r) => [r.quote, r.status])).toEqual([["70000", "confirmed"]]);
  s().addReply("Please add a gallery page.");
  expect(p().requirements.filter((r) => r.category === "budget").map((r) => r.quote)).toEqual(["70000"]);
});

test("a corrected date can be settled from both sides", () => {
  const text = "Need a website. Launch by 15 March, actually no, ASAP.";
  const dates = () => p().requirements.filter((r) => r.category === "deadline").map((r) => [r.quote, r.status]);
  s().startProject(text);
  s().resolveContradiction(p().contradictions[0].id, "earlier");
  expect(dates()).toEqual([["15 March", "confirmed"]]);
  s().startProject(text);
  s().resolveContradiction(p().contradictions[0].id, "later");
  expect(dates()).toEqual([["ASAP", "unclear"]]);
  s().startProject(text);
  answer(/exact delivery date/i, "2099-03-20");
  expect(dates()).toEqual([["2099-03-20", "confirmed"]]);
  expect(p().contradictions.filter((c) => c.state === "open")).toEqual([]);
});

test("projects saved before this change learn which words were ours", () => {
  s().startProject("Need a modern website.");
  answer(/who writes the text/i, "The client");
  const old = { ...p(), messages: p().messages.map(({ ours: _drop, ...m }) => m) };
  expect(withOurWords(old).messages).toEqual(p().messages);
});
