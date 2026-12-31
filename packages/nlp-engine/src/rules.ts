import * as chrono from "chrono-node";
import type { Message, Requirement } from "@briefready/shared";
import { findVague } from "./lexicon";
import { split } from "./split";

const NEGATION = /\b(no|not|without|don['\u2019]?t|do not|nahi|nahin)\b/i;
const HEDGE = /\b(maybe|might|perhaps|later|if|not sure|possibly|shayad|agar|don['\u2019]?t know)\b/i;
const DUTY = /\b(i|we)(['\u2019]ll| will| shall| can)\b|\bdunga\b|\bbhej/i;
const BUDGET = /(?:\u20B9|\$|\brs\.?|\binr)\s?\d[\d,]*k?|\bbudget\b[^,.]*\d[\d,]*k?/gi;
const ITEMS: [string, RegExp][] = [
  ["page", /\b(?!(?:a|an|the|one|two|three|four|five|\d+|each|every|per|of|this)\b)\w+ page\b/gi],
  ["feature", /\b(contact form|login|sign ?up|online payments?|payments?|booking|cart|search|chat|gallery)\b/gi],
  ["deliverable", /\b(website|web site|mobile app|app|logo|poster|brochure|video|reel|blog|article)\b/gi],
];

export function extract(message: Message): Requirement[] {
  const found: Requirement[] = [];
  const seen = new Map<string, number>();

  for (const clause of split(message.text)) {
    const hedged = HEDGE.test(clause.text);
    const add = (category: string, offset: number, quote: string, unclear: boolean, question: string | null = null) => {
      const start = clause.start + offset;
      const base = message.id + ":" + category + ":" + quote.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      const count = (seen.get(base) ?? 0) + 1;
      seen.set(base, count);
      const review = unclear || hedged;
      found.push({
        id: count > 1 ? base + "#" + count : base, title: quote, category,
        status: review ? "unclear" : "confirmed", description: clause.text,
        quote, messageId: message.id, start, end: start + quote.length,
        clarificationQuestion: question ?? (review ? "Can you confirm: " + quote + "?" : null),
        priority: category === "deadline" || category === "budget" ? "dealbreaker" : "important",
        relatedIds: [], detectedBy: "rules", needsReview: hedged,
      });
    };

    if (NEGATION.test(clause.text) && !hedged) { add("exclusion", 0, clause.text, false); continue; }
    if (hedged) { add("constraint", 0, clause.text, true); continue; }

    const duty = DUTY.test(clause.text);
    if (duty) add("responsibility", 0, clause.text, false);
    else for (const [category, pattern] of ITEMS)
      for (const m of clause.text.matchAll(pattern)) add(category, m.index, m[0], false);

    for (const m of clause.text.matchAll(BUDGET)) add("budget", m.index, m[0], false);
    for (const d of chrono.parse(clause.text, new Date(message.createdAt))) add("deadline", d.index, d.text, false);
    for (const hit of findVague(clause.text)) add(hit.entry.category, hit.start, hit.phrase, true, hit.entry.question);
  }
  return found;
}
