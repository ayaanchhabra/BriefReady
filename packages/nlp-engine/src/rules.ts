import * as chrono from "chrono-node";
import type { Message, ProjectType, Requirement } from "@briefready/types";
import { classify, type Classifier, type Label } from "./classifier";
import { findDomains, isDomain, partsOf } from "./domains";
import { findVague } from "./lexicon";
import { split } from "./split";
import { scopes, type Scope } from "./scope";

const N = "(?:\\d+|one|two|three|four|five|six|seven|eight|nine|ten|ek|do|teen|char|paanch)";
const re = (source: string) => new RegExp("(?<![\\p{L}\\p{N}])(?:" + source + ")(?![\\p{L}\\p{N}])", "giu");

const DUTY_VERB = "(?:send|share|provide|give|write|handle|upload|supply|arrange|buy|manage|maintain|prepare|take care of|pay for|host|bring|invite|record|select|choose|hire|enter|update|check|pick)";
const CLIENT_DUTY = re("(?:i|we)(?:['\u2019]ll| will| shall| can|['\u2019]m going to) (?:also )?" + DUTY_VERB + "|(?:i|we) (?:already |will )?(?:provide|bring|pay for|own|handle|supply)|(?:my|our) \\p{L}+(?: \\p{L}+)? will " + DUTY_VERB + "|is on (?:us|me)|(?:de |bhej )?(?:dunga|dungi|denge)|bhej denge");
const FREELANCER_DUTY = re("you(?:['\u2019]ll| will| should| must| need to| have to)? (?:also )?" + DUTY_VERB + "|please " + DUTY_VERB + "|(?:aap|tum)(?: \\p{L}+){1,4} (?:karoge|karna|doge|dena)");
const NUM = "\\d+(?:,\\d+)*(?:\\.\\d+)?", BIG = "(?:k|lakhs?|lacs?|crores?|cr|million|mn|billion|bn|m)";
const BUDGET = re("(?:budget[^,.\\n]{0,20}?)?(?:(?:\u20B9|\\$|\u20AC|\u00A3|rs\\.?|inr|usd|eur|gbp|aed)\\s?" + NUM + "(?:\\s?" + BIG + ")?|" + NUM + "k?\\s?(?:" + BIG + " )?(?:rupees|rs|inr|dollars|usd|euros?)|" + NUM + "\\s?(?:lakhs?|lacs?|crores?|cr)(?! (?:people|users|citizens|families|customers|patients|students|farmers|units|litres|trees|homes|voters)))|budget[^,.\\n\\d]{0,25}" + NUM + "(?:\\s?" + BIG + ")?|(?:spend|pay|limit is|not more than|set aside)(?: up to| around| about)? (?:\\d+(?:,\\d+)*k|\\d[\\d,]{2,})|\\d+k (?:a|per) (?:month|week|\\p{L}+)|(?:limit is|under|up to) \\d+k|\\d{3,} per (?:episode|post|article|page|photo|product|piece|video|month|week)");
const NOT_HAVING = /\b(?:don['\u2019]?t|do not) have\b|\bnahin? hai\b/i;
const SMALL_TALK = /\b(?:no|not a) (?:problem|rush|worries|issue|hurry)\b|\b(?:don['\u2019]?t|do not) worry\b|^\s*(?:no|nahi|not)\s*$|\b(?:i am|i['\u2019]m|we are|we['\u2019]re) not\b|\bquick (?:one|question|reply|response|call|note|chat)\b/i;
const DATE_CUE = /\b(?:by|before|deadline|due|need|needed|launch|live|ready|deliver\w*|finish\w*|complete\w*|within|in|till|until|tak|chah?iye|date)\b/i;
/** "Send your quotation by Friday" gives a date for a reply, not for the work. */
const REPLY_DATE = /\b(?:quot(?:e|es|ation|ations)|estimate|proposal|reply|respond|get back|let (?:me|us) know|meeting|call)\b/i;
/** The day of a wedding or a shoot is not always the day the work is due. */
const EVENT_DATE = /\b(?:photographer|photo ?shoot|shoot|wedding|event|ceremony|function|party)\b/i, DUE = /\b(?:by|before|deadline|due|deliver\w*|ready|need it)\b/i;
/** "Can you write 6 posts?" is a request, not a promise about who does what. */
const ASKING = /^(?:hi|hey|hello|please)?,?\s*(?:can|could|would|will) you\b/i;
/** "Remove the pauses" is work to do. In a later change request it takes something out. */
const REMOVE_WORK = /^(?:please )?remove\b/i;
const GOAL = re("(?:so that|so (?:my|our|customers|people|users|they)|(?:the |our |my )?(?:goal|aim|purpose|objective) is|to (?:increase|reduce|cut|boost|connect|serve|raise|attract|sell|promote|showcase|show off|get more|reach|grow|improve|help|let|allow|bring|advertise|take orders))");
/** "Customers should see their orders": what somebody must be able to do. */
const ABILITY = /^(?!(?:it|i|we|you|this|that|please)\b)(?:the |our |my |each |every )?[\p{L}]+(?: [\p{L}]+){0,2} (?:should|must|can|needs? to) (?:also )?(?:be able to )?[\p{L}]+|\b(?:kar|dekh|bhej|le|de|daal|book|order) (?:sake|sakein|sakte|paye)\b/iu;
const PASS = re("(?:it |they |the (?:site|website|app|page|video) )?(?:must|should) (?:load|open|work|run|pass|support)[^,]*|(?:done|finished|complete|accepted) when[^,]*");

const PAGE_NAME = "(?:home|about(?: us)?|services?|menu|contact(?: us)?|gallery|portfolio|blog|faqs?|pricing|products?|shop|testimonials?|reviews|team|careers?|booking|events?)";
const PAGE_COUNT = re(N + "[- ]pages?");
/** [category, title, pattern]. The whole match becomes the quote. */
const FACTS: [string, string | null, RegExp][] = [
  ["page_count", "Page count", PAGE_COUNT],
  ["page", null, re(PAGE_NAME + " (?:pages?|screens?)|(?!(?:a|an|the|" + N + "|each|every|per|of|this|landing|new|more|web|single|all|other|extra)\\b)[\\p{L}]+ (?:page|screen)")],
  ["frequency", "Posting frequency", re(N + " (?:posts?|reels?) (?:per|a|every) (?:day|week|month)|daily posts?|weekly posts?")],
  ["deliverable", null, re("(?:" + N + " )?(?:websites?|web sites?|(?:portfolio|company|business|personal|new) sites?|landing pages?|mobile apps?|android apps?|ios apps?|web apps?|apps?|logos?|posters?|brochures?|banners?|flyers?|business cards?|videos?|reels?|blog (?:posts?|articles?)|articles?|blogs|product descriptions?|online (?:stores?|shops?|portals?)|e-?commerce (?:site|store|website)|portals?|catalogues?|menu cards?|visiting cards?|pitch decks?|infographics?|podcasts?|(?:packaging|t-?shirt|invitation|menu) designs?|(?:wedding|party) (?:cards?|invites?)|newsletters? templates?)|" + N + " (?:edited )?(?:photos?|images?|posts?|designs?)")],
  ["feature", null, re("(?:contact|enquiry|inquiry|feedback|order) form|" + PAGE_NAME + " sections?|log ?in|sign ?in|sign ?up|online payments?|upi payments?|payments?|online (?:ordering|orders?|booking)|bookings?|appointments?|(?:shopping )?cart|checkout|search(?: bar)?|(?:live )?chat|(?:photo )?gallery|reviews?|notifications?|newsletter|admin (?:panel|dashboard)|dashboard|google maps?|map|whatsapp button|order tracking|coupons?|wishlist|dark mode")],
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
/** Sizes and times of larger projects. Every unit is its own point, because one project has several. */
const SIZES: [string, string | null, RegExp][] = [
  ["timeline", "Project length", re("(?:(?:within|over|in|across|for)(?: the)?(?: next| about| around)? )?" + N + "(?:\\s?(?:-|to)\\s?\\d+)?[- ](?:years?|months?)(?: (?:plan|project|programme|program|timeline|contract|period))?(?! (?:old|ago|back|of|warranty|experience))")],
  ["timeline", "Finish year", re("(?:by|before|until) (?:the end of )?20[2-9]\\d(?![-/]\\d)")],
  ["phases", "Phases", re(N + " (?:phases|stages)")],
  ["size_area", "Area", re(NUM + "\\s?(?:sq\\.? ?(?:ft|feet|m|met(?:re|er)s?|km|yards?)\\.?|square (?:feet|foot|met(?:re|er)s?|kilomet(?:re|er)s?|yards?)|sqft|acres?|hectares?|bighas?)")],
  ["size_length", "Length", re(NUM + "[- ]?(?:kms?|kilomet(?:re|er)s?)(?! (?:away|from))")],
  ["size_floors", "Floors", re(N + "[- ](?:floors?|storeys?)")],
  ["size_beds", "Beds", re(NUM + "[- ]beds?(?:ded)?")],
  ["size_power", "Capacity", re(NUM + "\\s?(?:mw|kw|gw|mwh|megawatts?|kilowatts?|mld|(?:million |lakh )?lit(?:re|er)s?)(?: (?:per|a|each) day)?")],
  ["size_output", "Output", re(NUM + "(?: [\\p{L}]+)? (?:per|a|each|every) (?:hour|day|week|month|year)")],
  ["size_people", "Number of people", re("\\d+(?:,\\d+)*(?:\\s?(?:k|lakh|crore|million))? (?:\\p{L}+ ){0,2}(?:people|engineers|drivers|members|owners|employees|staff|guests|attendees|participants|delegates|students|users|trainees|managers|patients|residents|families|households|women|children|farmers|citizens|volunteers|workers|teachers|passengers)")],
  ["size_count", null, re("\\d+(?:,\\d+)* (?:units|bedrooms|factories|plants|hospitals|clinics|countries|states|cars|apartments|flats|villas|homes|houses|shops|stores|branches|offices|rooms|lanes|stations|desks|seats|workstations|suppliers|vendors|cities|towns|villages|schools|cent(?:re|er)s|districts|wards|locations|sites|machines|servers|laptops|trucks|lessons|modules|sessions|hours|batches|products)")],
];
/** "Near the park" says where something is. It does not ask for a park. */
const NEXT_TO = /\b(?:near|next to|behind|opposite|beside|close to|away from|like|old|existing|current|present)(?: (?:a|an|the|our|my))?\s*$/i;
/** Rules for web pages and videos that would misread a larger project, such as "landscape". */
const SMALL_ONLY = new Set(["page", "page_count", "ratio", "resolution", "mobile_responsive", "duration", "platforms"]);
/** A place named right after the thing to be made: "a hospital in Pune". */
const PLACE = /^[^,.]{0,30}? (?:in|near|outside|at|to) ((?:\p{Lu}[\p{L}]+)(?:[ -]\p{Lu}[\p{L}]+){0,2})/u;
const NOT_A_PLACE = /^(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|mon|tue|wed|thu|fri|sat|sun|hindi|english|marathi|tamil|telugu|bengali|gujarati|punjabi|urdu|excel|sap|phase|q[1-4])/i;

const ONE_PHASE = /\b(?:first|second|next|last|one|this|1st|2nd) (?:phase|stage|part)\b/i;
const ENDS = /\b(?:finish\w*|complete\w*|ready|deliver\w*|end)\b/i;
const STARTS = /\b(?:starts?|begins?|kick[- ]?off)\b/i;

/** "2-3 options" and "20-25k" are one answer, so the quote keeps both numbers. */
function widen(text: string, at: number, quote: string): { at: number; quote: string; range: boolean } {
  if (!/\d/.test(quote)) return { at, quote, range: false };
  const before = /^\D{0,3}\d/.test(quote) ? /(?:(?:\u20B9|\$|rs\.?|inr|usd)\s?)?\d[\d,]*(?:\.\d+)?\s?(?:k|lakhs?|crores?|million|billion)?\s?(?:-|\u2013|to|or)\s?$/i.exec(text.slice(0, at))?.[0] ?? "" : "";
  const after = /\d\s?(?:k|lakhs?|crores?|million|billion)?$/i.test(quote) ? /^\s?(?:-|\u2013|to|or)\s?(?:(?:\u20B9|\$|rs\.?)\s?)?\d[\d,]*(?:\.\d+)?(?:\s?(?:k|lakhs?|lacs?|crores?|cr|million|billion|rupees|rs))?(?![\p{L}\d])/iu.exec(text.slice(at + quote.length))?.[0] ?? "" : "";
  return { at: at - before.length, quote: before + quote + after, range: !!(before || after) };
}
const TITLES: Record<string, string> = { deadline: "Deadline", budget: "Budget", design: "Design preference", mobile_responsive: "Mobile support" };
const QUESTIONS: Record<string, (quote: string) => string> = {
  content: (q) => "Who will provide the " + q.toLowerCase() + "?",
  deadline: (q) => "Is \u201C" + q + "\u201D the delivery date?",
  acceptance: () => "How will you check this? Can you give a number?",
};
const DEALBREAKER = new Set(["deadline", "budget", "page_count"]);
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const slug = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");

const categoryOf = (label: Label, text: string) => label !== "responsibility" ? label : /\b(?:you|aap|tum)\b/i.test(text) ? "freelancer_responsibility" : "client_responsibility";

export interface Span { start: number; end: number; quote: string; }

/** Names listed after "pages" or an "N-page website with ...". Only returned when every listed item is a page name. */
export function listedPages(text: string): { count: Span | null; wanted: number; names: Span[]; list: Span }[] {
  const words = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
  const out = [];
  for (const m of text.matchAll(/(?:\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)[- ])?pages?\b[^.!?\n:]*?(?:\bwith\b|\bsuch as\b|\bincluding\b|\blike\b|:|\s[-\u2013]\s|\bare\b)\s*([^.!?\n]+)/gi)) {
    const at = m.index + m[0].length - m[2].length;
    const names: Span[] = [], other: Span[] = [];
    for (const part of m[2].matchAll(/[^,&]+?(?=\s*(?:,|&|\band\b|\baur\b|$))/gi)) {
      const clean = part[0].replace(/^\s*(?:and\b|aur\b|a\b|an\b|the\b|\s)*/i, "");
      const quote = clean.trim();
      if (!quote) continue;
      const start = at + part.index + part[0].length - clean.length;
      if (new RegExp("^" + PAGE_NAME + "(?: pages?)?$", "i").test(quote)) names.push({ start, end: start + quote.length, quote });
      else other.push({ start, end: start + quote.length, quote });
    }
    const wanted = m[1] ? Number(m[1]) || words.indexOf(m[1].toLowerCase()) + 1 : 0;
    if (other.length) {
      // "5 pages: home, trainers, ..." may use names we do not know. They count only when the list has exactly that many short names.
      if (names.length < 2 || names.length + other.length !== wanted || other.some((o) => o.quote.split(/\s+/).length > 2)) continue;
      names.push(...other);
      names.sort((a, b) => a.start - b.start);
    }
    if (names.length < 2) continue;
    const count = m[1] ? /^(\d+|\w+)[- ]pages?/i.exec(m[0])! : null;
    out.push({
      count: count && { start: m.index, end: m.index + count[0].length, quote: count[0] },
      wanted, names, list: { start: at, end: at + m[2].trimEnd().length, quote: m[2].trimEnd() },
    });
  }
  return out;
}

const clauseDate = (message: Message) => { const d = new Date(message.createdAt); return Number.isNaN(d.getTime()) ? new Date() : d; };
export const datesIn = (text: string, message: Message) =>
  // "May" and "2 min" alone are not dates, and "last week" is never a deadline.
  chrono.parse(text, clauseDate(message)).filter((d) => !/^(?:may|sun|sat|now|yesterday|\d+\s?(?:min|sec)\w*|(?:last|past|for)\b.*|.*\bago)$/i.test(d.text) && (d.start.isCertain("day") || d.start.isCertain("weekday") || d.start.isCertain("month")));

/** With a type, it also reads the sizes and parts that belong to that kind of larger project. */
export function extract(message: Message, classifier: Classifier | null = null, type?: ProjectType): Requirement[] {
  const domain = type && isDomain(type) ? type : null;
  const found: (Requirement & { clause: number })[] = [];
  const seen = new Map<string, number>();
  const pages = (domain ? [] : listedPages(message.text)).flatMap((l) => l.names);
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

  /** For words that no rule understood. A weak guess stays unclear, and a very weak one is dropped. */
  function suggest({ model, thresholds }: Classifier, scope: Scope, clause: number) {
    const { label, confidence } = classify(scope.text, model);
    if (label === "none" || confidence < thresholds.suggest) return;
    push(scope, clause, categoryOf(label, scope.text), scope.start, scope.text, { unclear: confidence < thresholds.confirm, title: capital(scope.text) });
    const added = found.at(-1)!;
    found[found.length - 1] = { ...added, detectedBy: "classifier", confidence: Math.round(confidence * 100) / 100, needsReview: added.status === "unclear" };
  }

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
      const wide = (pattern: RegExp) => each(pattern).map((m) => { const w = widen(text, m.start - scope.start, m.quote); return { quote: w.quote, start: scope.start + w.at, range: w.range }; });
      const which = (m: { quote: string; range: boolean }) => m.range ? { unclear: true, question: "Which number should we plan for: \u201C" + m.quote + "\u201D?" } : {};

      if (scope.kind === "unsure") { push(scope, index, "constraint", scope.start, text, { title: capital(text) }); continue; }
      if (scope.kind === "excluded") {
        // "Don't make it too expensive" is a vague budget, not something to leave out.
        const price = findVague(text).find((h) => h.entry.category === "budget");
        if (price) { push(scope, index, "budget", scope.start + price.start, price.phrase, { unclear: true, question: price.entry.question }); continue; }
        if (message.kind === "original" && REMOVE_WORK.test(text)) { push(scope, index, "feature", scope.start, text, { title: capital(text) }); continue; }
        push(scope, index, NOT_HAVING.test(text) ? "constraint" : "exclusion", scope.start, text, { title: capital(text) });
        continue;
      }

      const client = text.search(CLIENT_DUTY) >= 0, freelancer = !ASKING.test(text) && text.search(FREELANCER_DUTY) >= 0;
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

      const budgets = wide(BUDGET);
      for (const m of budgets) if (free(m.start, m.start + m.quote.length)) { push(scope, index, "budget", m.start, m.quote, which(m)); taken.push({ start: m.start, end: m.start + m.quote.length }); }

      const made = client || freelancer ? [] : findDomains(text);
      for (const hit of made) {
        const start = scope.start + hit.start, end = scope.start + hit.end;
        if (!free(start, end)) continue;
        // In a marketing plan, "college events" is a part of the plan and not a second project.
        if (domain && hit.type !== domain && each(partsOf(domain)).some((m) => m.start < end && m.start + m.quote.length > start)) continue;
        taken.push({ start, end });
        // A thing from another kind of project may be background, so ask.
        push(scope, index, "deliverable", start, hit.quote, type && hit.type !== type ? { unclear: true, question: "Is \u201C" + hit.quote + "\u201D part of this project too?" } : {});
        const where = domain ? PLACE.exec(text.slice(hit.end)) : null;
        if (where && !NOT_A_PLACE.test(where[1])) {
          const at = end + where[0].length - where[1].length;
          push(scope, index, "location", at, where[1], { title: "Location" });
          taken.push({ start: at, end: at + where[1].length });
        }
      }
      if (domain && !client && !freelancer) {
        for (const [category, title, pattern] of SIZES) for (const m of wide(pattern)) {
          const end = m.start + m.quote.length;
          if (!free(m.start, end)) continue;
          taken.push({ start: m.start, end });
          // "The first phase in 3 years" is not the length of the whole project.
          push(scope, index, category, m.start, m.quote, { title, ...(category === "timeline" && ONE_PHASE.test(text) ? { unclear: true, question: "Is \u201C" + m.quote + "\u201D for one phase or for the whole project?" } : {}), ...which(m) });
        }
        for (const m of each(partsOf(domain))) {
          const end = m.start + m.quote.length;
          if (!free(m.start, end) || NEXT_TO.test(text.slice(0, m.start - scope.start))) continue;
          taken.push({ start: m.start, end });
          push(scope, index, "feature", m.start, m.quote);
        }
      }

      if (!client && !freelancer) for (const [category, title, pattern] of FACTS)
        if (!domain || !SMALL_ONLY.has(category)) for (const m of wide(pattern)) {
          const end = m.start + m.quote.length;
          if (!free(m.start, end)) continue;
          taken.push({ start: m.start, end });
          push(scope, index, category, m.start, m.quote, { title, unclear: category === "content", ...which(m) });
        }

      for (const d of datesIn(text, message)) {
        const start = scope.start + d.index;
        if (!free(start, start + d.text.length)) continue;
        if (domain && STARTS.test(text) && !ENDS.test(text)) { push(scope, index, "start_date", start, d.text, { title: "Start date" }); continue; }
        if (domain === "events" && !DUE.test(text)) {
          // "12 and 13 February" has two days, and the first one is not in this quote.
          const more = /\d(?:st|nd|rd|th)?\s*(?:,|and|&|-|to)\s*$/i.test(message.text.slice(0, start));
          push(scope, index, "timeline", start, d.text, { title: "Event date", unclear: more, question: more ? "On which days exactly is the event?" : undefined });
          continue;
        }
        push(scope, index, "deadline", start, d.text, { unclear: !DATE_CUE.test(text) || REPLY_DATE.test(text) || (EVENT_DATE.test(message.text) && !(domain === "product_launch" && /\blaunch/i.test(text)) && !DUE.test(text)) });
      }
      for (const hit of findVague(text)) {
        const tone = hit.entry.category === "design" && /\b(?:tone|writing|articles?|blogs?|language)\b/i.test(text);
        push(scope, index, tone ? "tone" : hit.entry.category, scope.start + hit.start, hit.phrase,
          { unclear: true, title: tone ? "Tone" : undefined, question: tone ? "How should the writing sound?" : hit.entry.question });
      }
      const nothing = !found.some((r) => r.start! < scope.end && r.end! > scope.start);
      if (nothing && ABILITY.test(text)) push(scope, index, domain && /\b(?:start|begin|finish|complete)\b/i.test(text) ? "constraint" : "feature", scope.start, text, { title: capital(text) });
      else if (classifier && nothing) suggest(classifier, scope, index);
    }
  });

  return found
    .map(({ clause, ...r }) => ({ ...r, relatedIds: clause < 0 ? [] : found.filter((o) => o.clause === clause && o.id !== r.id).map((o) => o.id) }))
    .sort((a, b) => a.start! - b.start!);
}
