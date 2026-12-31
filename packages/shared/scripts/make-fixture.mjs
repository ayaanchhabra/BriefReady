import { mkdirSync, writeFileSync } from "node:fs";

const text = "Need a modern website for my bakery. It should have a menu page and a contact form. I'll send the photos. Need it ASAP.";

function req(id, title, category, status, quote, question, priority = "important") {
  const start = quote ? text.indexOf(quote) : null;
  if (start === -1) throw new Error("Quote not found: " + quote);
  return {
    id, title, category, status, description: title, quote,
    messageId: quote ? "m1" : null, start, end: quote ? start + quote.length : null,
    clarificationQuestion: question, priority, relatedIds: [], detectedBy: "rules", needsReview: false,
  };
}

const requirements = [
  req("m1:deliverable:website", "Bakery website", "deliverable", "confirmed", "website for my bakery", null),
  req("m1:design:modern", "Modern design", "design", "unclear", "modern", "What does modern mean to you?"),
  req("m1:page:menu", "Menu page", "page", "confirmed", "menu page", null),
  req("m1:feature:contact-form", "Contact form", "feature", "confirmed", "contact form", "Which fields should the form have?"),
  req("m1:responsibility:photos", "Client sends photos", "responsibility", "confirmed", "I'll send the photos", null),
  req("m1:deadline:asap", "Deadline", "deadline", "unclear", "ASAP", "What exact delivery date?", "dealbreaker"),
  req("website.page_count", "Total page count", "page", "missing", null, "How many pages in total?", "dealbreaker"),
  req("website.content", "Page text", "content", "missing", null, "Who provides the text?", "dealbreaker"),
  req("website.hosting", "Domain and hosting", "responsibility", "missing", null, "Who handles domain and hosting?"),
];

const questions = requirements
  .filter((r) => r.status !== "confirmed")
  .map((r, i) => ({
    id: "q:" + r.id, requirementId: r.id, text: r.clarificationQuestion,
    type: r.category === "deadline" ? "date" : "text",
    priority: r.priority, order: i + 1, state: "open",
  }));

const ambiguities = [
  { requirementId: "m1:design:modern", phrase: "modern", reason: "Style preferences differ.",
    interpretations: ["Minimal layout", "Bold colours and animation"], consequences: ["Design rework"],
    relatedDecisions: ["Colours", "Typography"], questions: ["What does modern mean to you?"] },
  { requirementId: "m1:deadline:asap", phrase: "ASAP", reason: "No date is given.",
    interpretations: ["Within days", "Within a few weeks"], consequences: ["Missed expectations"],
    relatedDecisions: ["Launch scope"], questions: ["What exact delivery date?"] },
];

const out = new URL("../src/fixtures/", import.meta.url);
mkdirSync(out, { recursive: true });
writeFileSync(new URL("bakery.json", out), JSON.stringify({
  projectType: "website", mode: "sample", requirements, ambiguities, questions, contradictions: [],
}, null, 2));
console.log("bakery.json created");
