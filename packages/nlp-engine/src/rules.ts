import * as chrono from "chrono-node";
import type { Message, Requirement } from "@briefready/types";
import { findVague } from "./lexicon";
import { split } from "./split";
import { scopes, type Scope } from "./scope";

const N = "(?:\\d+|one|two|three|four|five|six|seven|eight|nine|ten|ek|do|teen|char|paanch)";
const re = (source: string) => new RegExp("(?<![\\p{L}\\p{N}])(?:" + source + ")(?![\\p{L}\\p{N}])", "giu");

const DUTY_VERB = "(?:send|share|provide|give|write|handle|upload|supply|arrange|buy|manage|maintain|prepare|take care of|pay for|host)";
const CLIENT_DUTY = re("(?:i|we)(?:['\u2019]ll| will| shall| can|['\u2019]m going to) (?:also )?" + DUTY_VERB + "|(?:de |bhej )?(?:dunga|dungi|denge)|bhej denge");
const FREELANCER_DUTY = re("you(?:['\u2019]ll| will| should| must| need to| have to)? (?:also )?" + DUTY_VERB + "|please " + DUTY_VERB);
const BUDGET = re("(?:budget[^,.\\n]{0,20}?)?(?:(?:\u20B9|\\$|rs\\.?|inr|usd)\\s?\\d[\\d,]*k?|\\d[\\d,]*k?\\s?(?:rupees|rs|inr|dollars|usd|lakhs?|lacs?))|budget[^,.\\n\\d]{0,25}\\d[\\d,]*k?");
const NOT_HAVING = /\b(?:don['\u2019]?t|do not) have\b|\bnahin? hai\b/i;
const SMALL_TALK = /\b(?:no|not a) (?:problem|rush|worries|issue|hurry)\b|\b(?:don['\u2019]?t|do not) worry\b|^\s*(?:no|nahi|not)\s*$/i;
const DATE_CUE = /\b(?:by|before|deadline|due|need|needed|launch|live|ready|deliver\w*|finish\w*|complete\w*|within|in|till|until|tak|chah?iye|date)\b/i;
const GOAL = re("(?:so that|so (?:my|our|customers|people|users|they)|(?:the |our |my )?(?:goal|aim|purpose|objective) is|to (?:increase|attract|sell|promote|showcase|show off|get more|reach|grow|improve|help|let|allow|bring|advertise|take orders))");
const PASS = re("(?:it |they |the (?:site|website|app|page|video) )?(?:must|should) (?:load|open|work|run|pass|support)[^,]*|(?:done|finished|complete|accepted) when[^,]*");

const PAGE_NAME = "(?:home|about(?: us)?|services?|menu|contact(?: us)?|gallery|portfolio|blog|faqs?|pricing|products?|shop|testimonials?|reviews|team|careers?|booking|events?)";
const PAGE_COUNT = re(N + "[- ]pages?");
/** [category, title, pattern]. The whole match becomes the quote. */
const FACTS: [string, string | null, RegExp][] = [
  ["page_count", "Page count", PAGE_COUNT],
  ["page", null, re(PAGE_NAME + " (?:pages?|screens?)|(?!(?:a|an|the|" + N + "|each|every|per|of|this|landing|new|more|web|single|all|other|extra)\\b)[\\p{L}]+ (?:page|screen)")],
  ["frequency", "Posting frequency", re(N + " (?:posts?|reels?) (?:per|a|every) (?:day|week|month)|daily posts?|weekly posts?")],
  ["deliverable", null, re("(?:" + N + " )?(?:websites?|web sites?|landing pages?|mobile apps?|android apps?|ios apps?|web apps?|apps?|logos?|posters?|brochures?|banners?|flyers?|business cards?|videos?|reels?|blog (?:posts?|articles?)|articles?|blogs|product descriptions?)|" + N + " (?:edited )?(?:photos?|images?|posts?|designs?)")],
  ["feature", null, re("(?:contact|enquiry|inquiry|feedback|order) form|log ?in|sign ?in|sign ?up|online payments?|upi payments?|payments?|online (?:ordering|orders?|booking)|bookings?|appointments?|(?:shopping )?cart|checkout|search(?: bar)?|(?:live )?chat|(?:photo )?gallery|reviews?|notifications?|newsletter|admin (?:panel|dashboard)|dashboard|google maps?|map|whatsapp button|order tracking|coupons?|wishlist|dark mode")],
  ["platforms", "Platform", re("android|ios|iphone")],
  ["mobile_responsive", "Mobile support", re("(?:work|open|look)s? (?:well |good |properly )?(?:on|in) (?:(?:all|my|the|both) )?(?:phones?|mobiles?|tablets?)")],
  ["length", "Word count", re("\\d[\\d,]* words(?: each)?")],
  ["duration", "Duration", re("\\d+[- ]?(?:seconds?|secs?|minutes?|mins?)(?: long)?(?! (?:walk|drive|away))")],
  ["ratio", "Aspect ratio", re("16:9|9:16|1:1|4:5|vertical|horizontal|landscape")],
  ["resolution", "Resolution", re("1080p?|720p|4k")],
  ["concepts", "Concepts", re(N + " (?:logo |design )?(?:concepts?|options)")],
  ["revision_limit", "Revision limit", re("(?:" + N + "|unlimited) (?:rounds? of )?(?:revisions?|changes|corrections)(?: rounds?)?")],
  ["formats", "File format", re("png|svg|pdf|jpe?g|mp4|mov|psd|ai files?")],
  ["constraint", null, re("wordpress|shopify|wix|woocommerce|react native|flutter|figma|photoshop|in (?:both )?(?:hindi|english|marathi|tamil|telugu|bengali|gujarati|punjabi|urdu)")],
  ["content", null, re("photos?|images?|pictures?|testimonials?|captions?|voice ?over|background music")],
];
const TITLES: Record<string, string> = { deadline: "Deadline", budget: "Budget", design: "Design preference", mobile_responsive: "Mobile support" };
const QUESTIONS: Record<string, (quote: string) => string> = {
  content: (q) => "Who will provide the " + q.toLowerCase() + "?",
  deadline: (q) => "Is \u201C" + q + "\u201D the delivery date?",
  acceptance: () => "How will you check this? Can you give a number?",
};
const DEALBREAKER = new Set(["deadline", "budget", "page_count"]);
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const slug = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");

export interface Span { start: number; end: number; quote: string; }

/** Names listed after "pages" or an "N-page website with ...". Only returned when every listed item is a page name. */
export function listedPages(text: string): { count: Span | null; wanted: number; names: Span[]; list: Span }[] {
  const words = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
  const out = [];
  for (const m of text.matchAll(/(?:\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)[- ])?pages?\b[^.!?\n:]*?(?:\bwith\b|\bsuch as\b|\bincluding\b|\blike\b|:|\bare\b)\s*([^.!?\n]+)/gi)) {
    const at = m.index + m[0].length - m[2].length;
    const names: Span[] = [];
    let every = true;
    for (const part of m[2].matchAll(/[^,&]+?(?=\s*(?:,|&|\band\b|\baur\b|$))/gi)) {
      const clean = part[0].replace(/^\s*(?:and\b|aur\b|a\b|an\b|the\b|\s)*/i, "");
      const quote = clean.trim();
      if (!quote) continue;
      const start = at + part.index + part[0].length - clean.length;
      if (new RegExp("^" + PAGE_NAME + "(?: pages?)?$", "i").test(quote)) names.push({ start, end: start + quote.length, quote });
      else every = false;
    }
    if (!every || names.length < 2) continue;
    const count = m[1] ? /^(\d+|\w+)[- ]pages?/i.exec(m[0])! : null;
    out.push({
      count: count && { start: m.index, end: m.index + count[0].length, quote: count[0] },
      wanted: m[1] ? Number(m[1]) || words.indexOf(m[1].toLowerCase()) + 1 : 0,
      names, list: { start: at, end: at + m[2].trimEnd().length, quote: m[2].trimEnd() },
    });
  }
  return out;
}

const clauseDate = (message: Message) => { const d = new Date(message.createdAt); return Number.isNaN(d.getTime()) ? new Date() : d; };
export const datesIn = (text: string, message: Message) =>
  // "May" and "2 min" alone are not dates.
  chrono.parse(text, clauseDate(message)).filter((d) => !/^(?:may|sun|sat|now|\d+\s?(?:min|sec)\w*)$/i.test(d.text) && (d.start.isCertain("day") || d.start.isCertain("weekday") || d.start.isCertain("month")));

export function extract(message: Message): Requirement[] {
  const found: (Requirement & { clause: number })[] = [];
  const seen = new Map<string, number>();
  const pages = listedPages(message.text).flatMap((l) => l.names);
  const taken: { start: number; end: number }[] = [];
  const free = (start: number, end: number) => !taken.some((t) => start < t.end && end > t.start);

  const push = (scope: Scope, clause: number, category: string, start: number, quote: string, o: { unclear?: boolean; question?: string; title?: string | null } = {}) => {
    const base = message.id + ":" + category + ":" + slug(quote);
    const count = (seen.get(base) ?? 0) + 1;
    seen.set(base, count);
    const review = !!o.unclear || scope.kind === "unsure";
    found.push({
      id: count > 1 ? base + "#" + count : base, title: o.title ?? TITLES[category] ?? capital(quote), category,
      status: review ? "unclear" : "confirmed", description: scope.text,
      quote, messageId: message.id, start, end: start + quote.length,
      clarificationQuestion: o.question ?? (review ? QUESTIONS[category]?.(quote) ?? "Do you want this now: \u201C" + quote + "\u201D?" : null),
      priority: DEALBREAKER.has(category) ? "dealbreaker" : "important",
      relatedIds: [], detectedBy: "rules", needsReview: scope.kind === "unsure", clause,
    });
  };

  for (const p of pages) {
    const scope: Scope = { text: p.quote + " page", start: p.start, end: p.end, kind: "stated" };
    push(scope, -1, "page", p.start, p.quote, { title: capital(p.quote.replace(/ pages?$/i, "")) + " page" });
    taken.push(p);
  }

  split(message.text).forEach((clause, index) => {
    for (const scope of scopes(clause)) {
      const text = scope.text;
      if (SMALL_TALK.test(text)) continue;
      const each = (pattern: RegExp) => [...text.matchAll(pattern)].map((m) => ({ quote: m[0], start: scope.start + m.index }));

      if (scope.kind === "unsure") { push(scope, index, "constraint", scope.start, text, { title: capital(text) }); continue; }
      if (scope.kind === "excluded") {
        push(scope, index, NOT_HAVING.test(text) ? "constraint" : "exclusion", scope.start, text, { title: capital(text) });
        continue;
      }

      const client = text.search(CLIENT_DUTY) >= 0, freelancer = text.search(FREELANCER_DUTY) >= 0;
      if (client || freelancer) push(scope, index, client ? "client_responsibility" : "freelancer_responsibility", scope.start, text, { title: capital(text) });

      const passes = client || freelancer ? [] : each(PASS).slice(0, 1);
      const phone = text.search(FACTS.find(([c]) => c === "mobile_responsive")![2]) >= 0;
      for (const m of passes) if (!phone) {
        push(scope, index, "acceptance", m.start, m.quote, { unclear: !/\d/.test(m.quote), title: capital(m.quote) });
        taken.push({ start: m.start, end: m.start + m.quote.length });
      }
      const goal = client || freelancer ? undefined : each(GOAL)[0];
      if (goal) {
        const quote = message.text.slice(goal.start, scope.end);
        if (quote.split(/\s+/).length > 2) push(scope, index, "objective", goal.start, quote);
      }

      const budgets = each(BUDGET);
      for (const m of budgets) { push(scope, index, "budget", m.start, m.quote); taken.push({ start: m.start, end: m.start + m.quote.length }); }

      if (!client && !freelancer) for (const [category, title, pattern] of FACTS)
        for (const m of each(pattern)) {
          const end = m.start + m.quote.length;
          if (!free(m.start, end)) continue;
          taken.push({ start: m.start, end });
          push(scope, index, category, m.start, m.quote, { title, unclear: category === "content" });
        }

      for (const d of datesIn(text, message)) {
        const start = scope.start + d.index;
        if (free(start, start + d.text.length)) push(scope, index, "deadline", start, d.text, { unclear: !DATE_CUE.test(text) });
      }
      for (const hit of findVague(text)) {
        const tone = hit.entry.category === "design" && /\b(?:tone|writing|articles?|blogs?|language)\b/i.test(text);
        push(scope, index, tone ? "tone" : hit.entry.category, scope.start + hit.start, hit.phrase,
          { unclear: true, title: tone ? "Tone" : undefined, question: tone ? "How should the writing sound?" : hit.entry.question });
      }
    }
  });

  return found
    .map(({ clause, ...r }) => ({ ...r, relatedIds: clause < 0 ? [] : found.filter((o) => o.clause === clause && o.id !== r.id).map((o) => o.id) }))
    .sort((a, b) => a.start! - b.start!);
}
