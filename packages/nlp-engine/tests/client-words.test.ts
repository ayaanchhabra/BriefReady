import { expect, test } from "vitest";
import { analyze, readable, unread } from "../src";
import type { Message } from "@briefready/types";

const message = (text: string, more: Partial<Message> = {}): Message => ({ id: "m1", kind: "original", order: 0, text, createdAt: "2027-01-01T10:00:00Z", ...more });
const run = (text: string) => {
  const result = analyze([message(text)]);
  for (const r of result.requirements) for (const e of r.quote ? [r, ...(r.also ?? [])] : []) expect(text.slice(e.start!, e.end!)).toBe(e.quote);
  return result;
};
const items = (text: string, status?: string) => run(text).requirements.filter((r) => r.quote && (!status || r.status === status)).map((r) => r.category + ": " + r.quote);
const of = (text: string, category: string) => run(text).requirements.filter((r) => r.category === category && r.quote);

test("the same thing said three times is one point that remembers every place", () => {
  const text = "I need a website. The website should have a menu page. Make the website blue and white theme.";
  const sites = of(text, "deliverable");
  expect(sites).toHaveLength(1);
  expect(sites[0].also).toHaveLength(2);
  expect(unread([message(text)], run(text).requirements)).toEqual([]);
});

test("plurals, capitals and a shorter name are the same thing", () => {
  expect(of("Website chahiye. WEBSITE must have login. Our new site is for a cafe.", "deliverable")).toHaveLength(1);
  expect(of("Make a mobile app. The app needs a login. Login should be simple.", "deliverable").map((r) => r.quote)).toEqual(["mobile app"]);
  expect(of("Make a mobile app. The app needs a login. Login should be simple.", "feature")).toHaveLength(1);
  expect(of("The video is for a wedding. I need 3 videos.", "deliverable").map((r) => r.quote)).toEqual(["3 videos"]);
});

test("different things stay apart", () => {
  expect(of("I need a website and a logo and a mobile app.", "deliverable")).toHaveLength(3);
  expect(of("I need an android app and an ios app.", "deliverable")).toHaveLength(2);
  expect(of("I need 3 videos for youtube and 5 videos for instagram.", "deliverable")).toHaveLength(2);
  expect(of("Website with 5 pages. No, I want 8 pages.", "page_count")).toHaveLength(2);
  expect(run("Website with 5 pages. We want 8 pages.").contradictions).toHaveLength(1);
});

test("links between points never lead to a point that was joined", () => {
  const { requirements } = run("The website needs a login. A modern website with login and a gallery page.");
  const ids = new Set(requirements.map((r) => r.id));
  for (const r of requirements) for (const id of r.relatedIds) { expect(ids.has(id)).toBe(true); expect(id).not.toBe(r.id); }
});

test("our own questions in a reply are never read as the client's words", () => {
  const text = "Who writes the text for the pages?\nThe client\n\nDo you need a login and a payment gateway?\nNo";
  const reply = message(text, { kind: "reply", ours: ["Who writes the text for the pages?", "Do you need a login and a payment gateway?"] });
  expect(readable(reply)).toHaveLength(text.length);
  expect(readable(reply)).not.toMatch(/login|writes/);
  expect(analyze([message("Need a website."), { ...reply, id: "m2", order: 1 }]).requirements.filter((r) => r.messageId === "m2")).toEqual([]);
  expect(unread([reply], [])).toEqual([]);
});

test.each([
  ["Budget 40 hazaar hai", "Budget 40 hazaar"], ["Budget is 40 thousand", "Budget is 40 thousand"], ["Need a website, 40 hazaar tak", "40 hazaar"],
])("%s keeps its unit", (text, quote) => { expect(of(text, "budget")).toMatchObject([{ quote, status: "confirmed" }]); });
test("a count in thousands is not money", () => {
  expect(of("Website for 20 thousand users. We have 5 lakh followers and 2 hazaar log.", "budget")).toEqual([]);
});
test("40 hazaar and 40k are the same amount, and a tiny budget is asked about", () => {
  expect(run("Budget 40 hazaar hai. Budget is 40k.").contradictions).toEqual([]);
  expect(of("Budget 40", "budget")[0].status).toBe("unclear");
});

test.each(["My friend's website cost 2 lakh", "Another agency quoted 2.5 lakh", "Our old website cost 50k", "Mere dost ki website 2 lakh ki bani"])("%s is not the client's budget", (text) => {
  const got = run("Need a website. " + text + ".").requirements;
  expect(got.filter((r) => r.category === "budget" && r.quote)).toEqual([]);
  expect(got.find((r) => r.title === "Somebody else's price")).toMatchObject({ status: "unclear", quote: text });
});
test("the client's own amount next to somebody else's still counts", () => {
  for (const text of ["My friend paid 2 lakh but my budget is 50k.", "My friend paid 2 lakh, my budget is 50k.", "My friend paid 2 lakh and my budget is 50k.", "Our current website cost us 1 lakh per year and budget is 50k."])
    expect(of(text, "budget")).toMatchObject([{ status: "confirmed", quote: "budget is 50k" }]);
});

test("a correction is not an exclusion, and both dates are shown", () => {
  for (const text of ["Need a website. Launch by 15 March, actually no, ASAP.", "Need a website. Launch by 15 March. Actually no, ASAP."]) {
    const r = run(text);
    expect(r.requirements.filter((x) => x.category === "exclusion")).toEqual([]);
    expect(r.requirements.filter((x) => x.category === "deadline").map((x) => [x.quote, x.status])).toEqual([["15 March", "unclear"], ["ASAP", "unclear"]]);
    expect(r.contradictions).toMatchObject([{ evidenceA: { quote: "15 March" }, evidenceB: { quote: "ASAP" } }]);
  }
  expect(run("Budget is 50k, no wait, budget is 80k.").contradictions).toHaveLength(1);
  expect(items("Website needed. Actually no payments.", "confirmed")).toContain("exclusion: Actually no payments");
});

test.each(["It should not be slow", "The site must not look boring", "I don't want it to be complicated", "It should not look cheap"])("%s is a wish about quality", (text) => {
  const got = run("Need a website. " + text + ".").requirements.filter((r) => r.quote?.includes("not") || r.quote?.includes("don't"));
  expect(got).toMatchObject([{ category: "constraint", status: "unclear" }]);
});
test("real exclusions stay", () => {
  for (const text of ["No login", "We do not want online payments", "The form should not be on the home page", "No app needed"]) expect(items("Need a website. " + text + ".", "confirmed")).toContain("exclusion: " + text);
  expect(items("A logo is needed but photos are not.", "confirmed")).toContain("exclusion: photos are not");
});

test("what is ready is the client's part, and what is not ready is asked about", () => {
  const text = "Need a website. Our logo is ready but photos are not.";
  expect(items(text)).toEqual(["deliverable: website", "client_responsibility: Our logo is ready", "content: photos are not"]);
  expect(of(text, "content")[0]).toMatchObject({ status: "unclear", clarificationQuestion: "When will the photos be ready?" });
});

test("a doubtful amount asks for the budget, not for a yes", () => {
  const r = run("Need a website. Budget is 50k, maybe 80k max.");
  expect(r.requirements.find((x) => x.quote === "maybe 80k max")).toMatchObject({ category: "budget", status: "unclear" });
  expect(r.questions.find((q) => q.requirementId.includes("80k"))).toMatchObject({ text: "What is the most you want to spend?", type: "number" });
});

test("two languages stay together, and Hinglish dates are read", () => {
  expect(items("Need a website. Hindi and English both.", "confirmed")).toContain("constraint: Hindi and English both");
  expect(of("Website chahiye, agle mahine tak chahiye", "deadline")).toMatchObject([{ quote: "agle mahine tak", status: "confirmed" }]);
});

test("what the client earned or sold is not the budget", () => {
  for (const text of ["We sold 500 cakes last year for 2 lakh.", "Our revenue is 5 lakh a month.", "We earn 50k per month.", "Our turnover was Rs 20 lakh."]) expect(of("Need a website. " + text, "budget")).toEqual([]);
  expect(of("We sold cakes for 2 lakh and my budget is 50k.", "budget")).toMatchObject([{ quote: "budget is 50k" }]);
});
test.each([["budget 2L", "budget 2L"], ["Budget ₹2L max", "Budget ₹2L"], ["Can I get a website in 10k?", "10k"], ["Need a logo for 5k", "5k"]])("%s is a budget", (text, quote) => {
  expect(of(text, "budget")).toMatchObject([{ status: "confirmed", quote }]);
});
test("2L and 2 lakh are the same, and counts are still not money", () => {
  expect(run("Budget 2L. Budget is 2 lakh.").contradictions).toEqual([]);
  expect(of("Need an app for 10k users.", "budget")).toEqual([]);
});
test("a range before the word budget is read", () => { expect(of("30k-40k budget, half now half later", "budget")).toMatchObject([{ status: "unclear", quote: "30k-40k budget" }]); });
test.each([["Wait, no: 8 pages not 5 pages.", "8 pages"], ["Website with 8 pages, not 5.", "8 pages"], ["Nahi nahi, 5 pages chahiye, 3 nahi.", "5 pages"]])("%s keeps the right number", (text, quote) => {
  expect(of(text, "page_count")).toMatchObject([{ status: "confirmed", quote }]);
  expect(items(text).filter((i) => i.startsWith("exclusion"))).toEqual([]);
});
test("no hurry leaves the date open", () => {
  const r = run("Need a website. The website is not urgent.");
  expect(r.requirements.filter((x) => x.category === "exclusion")).toEqual([]);
  expect(r.requirements.find((x) => x.category === "deadline")).toMatchObject({ status: "unclear", clarificationQuestion: "What exact delivery date do you need?" });
});
test("no hurry next to a real date changes nothing", () => { expect(of("Not urgent but need a website by 20 March.", "deadline")).toMatchObject([{ quote: "20 March", status: "confirmed" }]); });
test("smaller gaps", () => {
  expect(of("Need a site with a login.", "deliverable").map((r) => r.quote)).toEqual(["site"]);
  expect(items("Need a website. Cash on delivery also.", "confirmed")).toContain("feature: Cash on delivery");
  expect(of("I need it by 31/02/2027", "deadline")).toMatchObject([{ status: "unclear", quote: "31/02/2027" }]);
  expect(items("Need a website. We have a logo. Hosting we already have.", "confirmed")).toEqual(expect.arrayContaining(["client_responsibility: We have a logo", "client_responsibility: Hosting we already have"]));
  expect(items("Need a website. Use blue and white.", "confirmed")).toContain("design: blue and white");
  expect(items("Need a website, login but not for guests.").length && run("Need a website, login but not for guests.").projectType).toBe("website");
});
