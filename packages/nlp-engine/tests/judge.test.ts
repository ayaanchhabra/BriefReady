import type { Message, Requirement } from "@briefready/types";
import { expect, test } from "vitest";
import { analyze, isYesNo, merge, otherScript, unread } from "../src";

const say = (text: string, kind: Message["kind"] = "original"): Message[] => [{ id: "m1", kind, order: 0, text, createdAt: "2027-01-02T10:00:00Z" }];
const points = (text: string, kind?: Message["kind"]) => analyze(say(text, kind)).requirements.filter((r) => r.quote);
const list = (text: string, kind?: Message["kind"]) => points(text, kind).map((r) => `${r.category} ${r.status} ${r.quote}`);

test.each([
  ["Don't forget to add a contact form", "contact form"], ["Please do not forget the gallery", "gallery"], ["We can't do without a booking system", "booking"],
  ["It won't work without login", "login"], ["Not only a website but also a mobile app", "website"], ["Don't skip the contact form", "contact form"],
])("%s asks for it", (text, quote) => {
  expect(points(text).some((r) => r.category === "exclusion")).toBe(false);
  expect(points(text).find((r) => r.quote === quote)).toMatchObject({ status: "confirmed" });
});

test.each(["Don't add a contact form", "I do not want a blog", "We don't need login", "Website without WordPress", "No ads"])("%s still leaves it out", (text) => {
  expect(points(text).some((r) => r.category === "exclusion" && r.status === "confirmed")).toBe(true);
});

test.each(["Please drop the contact form", "Scrap online payments", "Can you remove the gallery?", "Let's drop the blog", "Actually, cancel the login"])("a later \"%s\" takes it out", (text) => {
  expect(points(text, "change_request").map((r) => r.category)).toEqual(["exclusion"]);
});

test("design words that start with drop are not removals", () => {
  for (const text of ["Drop shadow on the logo", "Drop-down menu on the website"]) expect(points(text, "reply").some((r) => r.category === "exclusion")).toBe(false);
});

test("a range is one budget, and an open budget is not an exclusion", () => {
  expect(analyze(say("Budget is between 20,000 and 30,000 rupees")).contradictions).toEqual([]);
  expect(list("Budget is between 20,000 and 30,000 rupees")).toEqual(["budget unclear Budget is between 20,000 and 30,000 rupees"]);
  for (const text of ["Budget is not fixed yet", "No budget constraints"]) expect(points(text)).toMatchObject([{ category: "budget", status: "unclear" }]);
});

test("a time limit is a deadline", () => {
  expect(list("The site must not take more than 2 weeks.")).toEqual(["deadline confirmed not take more than 2 weeks"]);
  expect(list("3 din mein chahiye")).toContain("deadline confirmed 3 din mein");
  expect(list("Build a website by May")).toContain("deadline confirmed May");
});

test("dates that passed, do not exist or can be read two ways are asked about", () => {
  for (const [text, quote] of [["Launch: 1st of Feb 2026", "1st of Feb 2026"], ["Deliver by 31 February 2027", "31 February 2027"], ["Need it by 03/04/2027", "03/04/2027"]])
    expect(list(text)).toEqual(["deadline unclear " + quote]);
  expect(list("Need it by 15/03/2027")).toEqual(["deadline confirmed 15/03/2027"]);
});

test("what a competitor has is not confirmed", () => {
  const got = points("Our competitor has a login and online payments, we don't want that. Need a website.");
  expect(got.filter((r) => r.status === "confirmed").map((r) => r.quote)).toEqual(["website"]);
});

test("common requests are read", () => {
  const got = list("Website with SEO, analytics and a blog. Customers pay via UPI. Blue and white colours. Menu, gallery and contact pages.").join("\n");
  for (const x of ["feature confirmed SEO", "feature confirmed analytics", "feature confirmed blog", "feature confirmed pay via UPI", "design confirmed Blue and white colours", "page confirmed Menu", "page confirmed gallery", "page confirmed contact"]) expect(got).toContain(x);
});

test("one video cannot have two lengths", () => {
  expect(analyze(say("The video should be 2 minutes long and no longer than 90 seconds")).contradictions).toHaveLength(1);
});

test("words that led to nothing are listed", () => {
  const skipped = (text: string) => unread(say(text), points(text)).map((u) => u.quote);
  expect(skipped("Hi John, need a website with a chatbot and a loyalty programme. Thanks!")).toEqual(["a chatbot", "a loyalty programme"]);
  expect(skipped("Need a website with a menu page.")).toEqual([]);
  expect(otherScript("मुझे वेबसाइट चाहिए")).toBe(true);
  expect(otherScript("café menu")).toBe(false);
});

test("every kind of freelance project asks for the budget", () => {
  for (const projectType of ["website", "mobile_app", "graphic_design", "video_editing", "content_writing", "photography", "social_media", "other"] as const)
    expect(analyze(say("We need help."), { projectType }).requirements.some((r) => r.category === "budget"), projectType).toBe(true);
});

test("only yes or no questions get Yes and No", () => {
  expect(["Is “5 March” the delivery date?", "Do you want this now: “chat”?", "Must it work well on phones?"].map(isYesNo)).toEqual([true, true, true]);
  expect(["What is the exact deadline you have in mind for the website?", "Is “3 years” for one phase or for the whole project?"].map(isYesNo)).toEqual([false, false]);
});

test("a question about the date does not put the website in doubt", () => {
  const text = "Need a modern website for my bakery. Need it ASAP.", start = text.indexOf("website");
  const found: Requirement = { id: "llm:1", title: "Website", category: "deliverable", status: "unclear", description: "", quote: "website", messageId: "m1", start, end: start + 7, clarificationQuestion: "What is the exact deadline you have in mind for the website?", priority: "important", relatedIds: [], detectedBy: "llm", needsReview: false };
  const got = merge(analyze(say(text)), { requirements: [found], ambiguities: [], questions: [], contradictions: [] }, {}, say(text));
  expect(got.requirements.find((r) => r.quote === "website")).toMatchObject({ status: "confirmed", needsReview: false });
  expect(got.questions.filter((q) => /deadline|\bdate\b/i.test(q.text))).toHaveLength(1);
});

test("a very long sentence gives a short question and a short id", () => {
  const r = points("Website. If " + "we get the approval from our partners we might want to think about ".repeat(10) + "a blog.").find((x) => x.status === "unclear")!;
  expect(r.clarificationQuestion!.length).toBeLessThan(200);
  expect(r.id.length).toBeLessThan(200);
});
