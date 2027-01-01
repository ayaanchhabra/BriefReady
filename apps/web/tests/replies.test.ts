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

test("the reply text from a check-in, pasted as a reply, is read as answers", () => {
  s().startProject("Need a modern website for my bakery.");
  s().addReply("How many pages in total?\n5\n\nWho writes the text for the pages?\nThe client\n\nWhat exact delivery date do you need?\n2099-03-20\n\nWhich look fits best?\nSomething else: Like a village shop\n\nAlso add a gallery page.");
  const by = (c: string) => p().requirements.find((r) => r.category === c);
  expect([by("page_count"), by("content_ownership"), by("deadline"), by("design")].map((r) => [r!.status, r!.quote])).toEqual([["confirmed", "5"], ["confirmed", "The client"], ["confirmed", "2099-03-20"], ["confirmed", "Like a village shop"]]);
  expect(p().requirements.some((r) => r.quote === "gallery page")).toBe(true);
  expect(skipped()).toEqual([]);
  const count = p().requirements.length;
  s().addReply("How many pages in total?\n5");
  expect(p().requirements).toHaveLength(count);
  expect(skipped()).toEqual([]);
});

test("a date that was answered is not asked again after it was removed", () => {
  s().startProject("Need a website.");
  answer(/exact delivery date/i, "2099-05-01");
  s().removeRequirement(p().requirements.find((r) => r.category === "deadline")!.id);
  s().addReply("Thanks!");
  expect(openQuestions(p()).some((q) => q.text.includes("2099"))).toBe(false);
});

test("an old version restored after a source edit still has true quotes", () => {
  s().startProject("Hello. Need a website with a login.");
  s().editMessageSource(p().messages[0].id, "Need a website with a login.");
  s().restoreVersion(1);
  const text = p().messages[0].text;
  for (const r of p().requirements) if (r.quote) expect(text.slice(r.start!, r.end!)).toBe(r.quote);
  expect(p().requirements.find((r) => r.quote === "website")).toBeDefined();
  s().editMessageSource(p().messages[0].id, "Need a site with a login.");
  s().restoreVersion(1);
  expect(p().requirements.some((r) => r.quote === "website")).toBe(false);
});

test("removing one side of a contradiction ends it", () => {
  s().startProject("Need a website with 5 pages. We want 8 pages.");
  s().removeRequirement(p().requirements.find((r) => r.quote === "8 pages")!.id);
  expect(p().contradictions.filter((c) => c.state === "open")).toEqual([]);
  s().addReply("Thanks!");
  expect(p().contradictions.filter((c) => c.state === "open")).toEqual([]);
});

test("a decision that was still open is new in a scope change, and accepting it settles it", () => {
  s().startProject("Need a website with a menu page.");
  s().agreeScope();
  s().checkScopeChange("We need 8 pages.");
  expect(p().scopeChanges[0]).toMatchObject({ type: "new" });
  s().setScopeChange(p().scopeChanges[0].id, "accepted");
  expect(p().requirements.filter((r) => r.category === "page_count").map((r) => [r.quote, r.status])).toEqual([["8 pages", "confirmed"]]);
});

test("a scope change accepted after its text was edited keeps a true quote", () => {
  s().startProject("Need a website.");
  s().agreeScope();
  s().checkScopeChange("Hello. Please add a gallery page.");
  const m = p().messages[1];
  s().editMessageSource(m.id, "Please add a gallery page.");
  s().setScopeChange(p().scopeChanges[0].id, "accepted");
  const r = p().requirements.find((x) => x.messageId === m.id)!;
  expect(p().messages[1].text.slice(r.start!, r.end!)).toBe("gallery page");
});
