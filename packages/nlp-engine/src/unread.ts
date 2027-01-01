import type { Message, Requirement } from "@briefready/types";
import { readable } from "./readable";
import { split } from "./split";

export interface Unread { messageId: string; start: number; end: number; quote: string }

/** Greetings, thanks and contact details ask for nothing. */
const CHAT = /^(?:(?:hi|hey|hello|dear|namaste|good (?:morning|afternoon|evening)|actually(?:,? no)?|no,? wait|(?:it is |it['\u2019]?s )?not (?:very |that |so )?urgent|no (?:rush|hurry)(?: though| at all)?|wait(?:,? no)?|sorry|thanks?|thank you|cheers|regards|best|kind regards|ok(?:ay)?|yes|sure|great|perfect|lol|please|sir|madam|team|all|there|everyone|so much|a lot|in advance|again|bye|see you|let me know|waiting for your reply)[\s,!]*)+$/iu;
const GREETING = /^(?:(?:[Hh]i|[Hh]ey|[Hh]ello|[Dd]ear) \p{Lu}\p{L}*(?: \p{Lu}\p{L}*)?|(?:I |i |[Ww]e )?[Hh]ope (?:you|this|all).*|\p{Lu}\p{L}+(?=$))$/u;
/** "... with a chatbot": words added to a point that was found, but not read themselves. */
const TAIL = /^\s*(?:with|having|including|that has|which has|plus)\s+(.{3,})$/i;
const CONTACT = /^(?:(?:call|text|whatsapp|email|mail|reach|contact) (?:me|us)\b.*|.*\b\d{10}\b.*|\S+@\S+)$/i;
const BACKGROUND = /^(?:i|we) (?:am|are|run|own|have been|started)\b|^(?:my name is|this is|i['\u2019]m)\b/i;

/** Words from other writing systems, such as Hindi. Our rules cannot read them. */
export const otherScript = (text: string) => (text.match(/\p{L}/gu) ?? []).filter((c) => !/\p{Script=Latin}/u.test(c)).length >= 3;

/** The parts of the client's messages that led to no point at all, so nothing is dropped in silence. */
export function unread(messages: Message[], requirements: Requirement[]): Unread[] {
  return messages.flatMap((m) => {
    // An answer to one of our questions is already kept with that question, so it was understood.
    if (m.ours?.length) return [];
    const used = requirements.flatMap((r) => [r, ...(r.also ?? [])]).filter((r) => r.messageId === m.id && r.start !== null);
    return split(readable(m)).flatMap((clause) => [...clause.text.matchAll(/(?:[^,]|,(?=\d))+/g)].flatMap((part): Unread[] => {
      const quote = part[0].trim(), start = clause.start + part.index + part[0].indexOf(quote), end = start + quote.length;
      if ((quote.match(/[\p{L}\p{N}]/gu) ?? []).length < 3 || CHAT.test(quote) || CONTACT.test(quote) || BACKGROUND.test(quote)) return [];
      const inside = used.filter((r) => r.start! < end && r.end! > start);
      if (!inside.length) return GREETING.test(quote) ? [] : [{ messageId: m.id, start, end, quote }];
      const last = Math.max(...inside.map((r) => r.end!)), tail = TAIL.exec(m.text.slice(last, end))?.[1].trim();
      return tail ? [{ messageId: m.id, start: end - tail.length, end, quote: tail }] : [];
    }));
  });
}
