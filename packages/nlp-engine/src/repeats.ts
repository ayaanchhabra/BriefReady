import type { Evidence, Requirement } from "@briefready/types";

const NUMBERS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
/** What a quote names, without small words, capitals and plurals. "5 Videos" is 5 of "video", and "the new site" is a "website". */
function name(category: string, quote: string): { count: string | null; words: string } {
  let words = quote.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  // Only things are counted and shortened. Dates, amounts and whole sentences must be the same words.
  if (!["deliverable", "feature", "page", "content"].includes(category)) return { count: null, words };
  words = words.replace(/\b([a-z]{3,}[^s\W])s\b/g, "$1").replace(/\blog in\b/g, "login").replace(/\bsign (in|up)\b/g, "sign$1").replace(/\be commerce\b/g, "ecommerce");
  if (category === "page") words = words.replace(/ (?:page|screen)$/, "");
  if (category !== "deliverable") return { count: null, words };
  words = words.replace(/\b(?:web ?)?site\b/g, "website").replace(/^(?:(?:the|a|an|ek|one|1|my|our|new) )+/, "");
  const first = /^\S+(?= )/.exec(words)?.[0] ?? "", count = /^\d+$/.test(first) ? first : NUMBERS.indexOf(first) > 1 ? String(NUMBERS.indexOf(first)) : null;
  return { count, words: count ? words.slice(first.length + 1) : words };
}

/** True when `again` adds nothing to `first`: the same words, or a shorter name for the same thing ("mobile app", later "the app"). */
export function repeats(first: Requirement, again: Requirement): boolean {
  if (first.category !== again.category || !first.quote || !again.quote) return false;
  const a = name(first.category, first.quote), b = name(again.category, again.quote);
  return !!b.words && (b.count === null || a.count === b.count) && (a.words === b.words || (first.category === "deliverable" && !b.words.includes(" ") && a.words.endsWith(" " + b.words)));
}

/** Notes another place where a point was said. */
export function saidAgain(r: Requirement, again: Requirement): Requirement {
  const places = [...(r.also ?? []), { messageId: again.messageId!, start: again.start!, end: again.end!, quote: again.quote! }, ...(again.also ?? [])];
  const seen = new Set([r.messageId + "@" + r.start]);
  const also = places.filter((e: Evidence) => !seen.has(e.messageId + "@" + e.start) && seen.add(e.messageId + "@" + e.start));
  return { ...r, also };
}

/** A client who writes "website" three times in one message wants one website. */
export function joinRepeats(found: Requirement[]): Requirement[] {
  const kept: Requirement[] = [], joined = new Map<string, string>();
  for (const r of found) {
    const same = (k: Requirement) => k.messageId === r.messageId;
    const known = kept.findIndex((k) => same(k) && repeats(k, r));
    // "The video ... 3 videos": the later words say more, so they become the point.
    const fuller = kept.flatMap((k, i) => (same(k) && repeats(r, k) ? [i] : []));
    if (known >= 0 && (kept[known].status === "confirmed" || r.status !== "confirmed")) {
      // "An android app, an ios app, and the app": it is not clear which one is meant, so the first one remembers it.
      joined.set(r.id, kept[known].id);
      kept[known] = saidAgain(kept[known], r);
    } else if (fuller.length === 1 && (r.status === "confirmed" || kept[fuller[0]].status !== "confirmed")) {
      joined.set(kept[fuller[0]].id, r.id);
      kept[fuller[0]] = saidAgain(r, kept[fuller[0]]);
    } else kept.push(r);
  }
  const final = (id: string): string => (joined.has(id) ? final(joined.get(id)!) : id);
  const links = new Map(kept.map((k) => [k.id, new Set<string>()]));
  for (const r of found) for (const id of r.relatedIds) if (final(id) !== final(r.id)) links.get(final(r.id))?.add(final(id));
  return kept.map((k) => ({ ...k, relatedIds: [...links.get(k.id)!] })).sort((a, b) => (a.messageId === b.messageId ? a.start! - b.start! : 0));
}
