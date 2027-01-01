import type { Contradiction, Evidence, Message, Requirement } from "@briefready/types";
import { corrected, datesIn, listedPages } from "./rules";

const stem = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").replace(/s\b/g, "").trim();
const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const amount = (s: string) => {
  const digits = /\d[\d,]*(?:\.\d+)?/.exec(s)?.[0].replaceAll(",", "");
  if (!digits) return WORDS.findIndex((w) => new RegExp("\\b" + w + "\\b", "i").test(s));
  return Number(digits) * (/\d\s?k\b/i.test(s) ? 1000 : /thousand|hazaa?r/i.test(s) ? 1000 : /lakh|lac|\d\s?l\b/i.test(s) ? 1e5 : /crore|\dcr\b|\bcr\b/i.test(s) ? 1e7 : /million|\bmn\b/i.test(s) ? 1e6 : /billion|\bbn\b/i.test(s) ? 1e9 : 1);
};

/** Conflicts inside the client's own words. Both quotes are returned and no side is chosen. */
export function contradictions(messages: Message[], reqs: Requirement[]): Contradiction[] {
  const out: Contradiction[] = [];
  const add = (evidenceA: Evidence, evidenceB: Evidence, explanation: string) => {
    const at = (e: Evidence) => e.messageId + "@" + e.start;
    const id = "c:" + at(evidenceA) + ":" + at(evidenceB);
    if (!out.some((c) => c.id === id)) out.push({ id, evidenceA, evidenceB, explanation, state: "open" });
  };
  const proof = (r: Requirement): Evidence => ({ messageId: r.messageId!, start: r.start!, end: r.end!, quote: r.quote! });

  for (const { id, text } of messages) for (const { count, wanted, names, list } of listedPages(text))
    if (count && wanted !== names.length)
      add({ messageId: id, ...count }, { messageId: id, ...list }, "The request says " + wanted + " page" + (wanted === 1 ? "" : "s") + " but lists " + names.length + ".");

  const exclusions = reqs.filter((r) => r.category === "exclusion");
  for (const r of reqs.filter((x) => ["feature", "page", "deliverable"].includes(x.category) && x.quote))
    for (const e of exclusions)
      if ((" " + stem(e.quote!) + " ").includes(" " + stem(r.quote!) + " ")) add(proof(e), proof(r), "This is left out in one place and asked for in another.");

  for (const m of messages) for (const [before, after] of corrected(m.text, reqs.filter((r) => r.messageId === m.id)))
    add(proof(before), proof(after), "The client seems to correct this in the same message.");

  // Conflicts between different messages are handled by the reply loop, which keeps the earlier answer.
  for (const m of messages) {
    const same = (category: string) => reqs.filter((r) => r.category === category && r.status === "confirmed" && r.messageId === m.id);
    const day = (r: Requirement) => datesIn(r.quote!, m)[0]?.start.date().toDateString();
    const compare = (list: Requirement[], value: (r: Requirement) => unknown, explanation: string) => {
      for (const later of list.slice(1)) if (value(later) !== value(list[0])) add(proof(list[0]), proof(later), explanation);
    };
    // Two videos can have two lengths. One video cannot.
    if (reqs.filter((r) => r.category === "deliverable" && r.messageId === m.id).length <= 1) compare(same("duration"), (r) => (amount(r.quote!) * (/min/i.test(r.quote!) ? 60 : 1)), "Two different lengths are given.");
    compare(same("deadline"), day, "Two different dates are given.");
    compare(same("page_count"), (r) => amount(r.quote!), "Two different page counts are given.");
    compare(same("budget"), (r) => amount(r.quote!), "Two different budgets are given.");
  }
  return out;
}
