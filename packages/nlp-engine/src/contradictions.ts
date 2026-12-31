import * as chrono from "chrono-node";
import type { Contradiction, Evidence, Message, Requirement } from "@briefready/shared";

const NUMBERS = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];

export function contradictions(messages: Message[], reqs: Requirement[]): Contradiction[] {
  const out: Contradiction[] = [];
  const add = (evidenceA: Evidence, evidenceB: Evidence, explanation: string) =>
    out.push({ id: "c" + (out.length + 1), evidenceA, evidenceB, explanation, state: "open" });
  const proof = (r: Requirement): Evidence => ({ messageId: r.messageId!, start: r.start!, end: r.end!, quote: r.quote! });

  for (const { id, text } of messages) {
    const count = /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)[- ]pages?\b/i.exec(text);
    if (!count) continue;
    const list = /(?:\bwith\b|:)\s*([^.!?\n]+)/i.exec(text.slice(count.index));
    if (!list) continue;
    const wanted = Number(count[1]) || NUMBERS.indexOf(count[1].toLowerCase()) + 1;
    const listed = list[1].split(/,|&|\band\b/i).filter((s) => s.trim()).length;
    const start = count.index + list.index + list[0].indexOf(list[1]);
    if (listed > 1 && listed !== wanted)
      add({ messageId: id, start: count.index, end: count.index + count[0].length, quote: count[0] },
        { messageId: id, start, end: start + list[1].length, quote: list[1] },
        "Stated " + wanted + " pages but listed " + listed + ".");
  }

  const exclusions = reqs.filter((r) => r.category === "exclusion");
  for (const r of reqs.filter((x) => x.category === "feature" && x.quote))
    for (const e of exclusions)
      if (e.quote!.toLowerCase().includes(r.quote!.toLowerCase())) add(proof(e), proof(r), "Excluded in one place, requested in another.");

  const day = (r: Requirement) =>
    chrono.parseDate(r.quote!, new Date(messages.find((m) => m.id === r.messageId)!.createdAt))?.toDateString();
  const dates = reqs.filter((r) => r.category === "deadline" && r.status === "confirmed");
  for (const later of dates.slice(1))
    if (day(later) !== day(dates[0])) add(proof(dates[0]), proof(later), "Two different deadlines.");

  return out;
}
