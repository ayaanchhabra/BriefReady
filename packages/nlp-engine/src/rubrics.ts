import type { Message, ProjectDomain, ProjectType, Requirement } from "@briefready/types";
import { DOMAINS, DOMAIN_TYPES, findDomains, hintDomain, isDomain, item, NEVER, type Item } from "./domains";
import { split } from "./split";

const TYPES: [ProjectType, RegExp][] = [
  ["mobile_app", /\b(?:mobile apps?|android|ios|apps?)\b/i],
  ["website", /\b(?:web ?sites?|(?:portfolio|company|business|personal|new) sites?|web apps?|landing pages?|online (?:stores?|shops?)|e-?commerce)\b/i],
  ["graphic_design", /\b(?:logos?|posters?|brochures?|banners?|flyers?|business cards?)\b/i],
  ["video_editing", /\b(?:videos?|reels?)\b/i],
  ["content_writing", /\b(?:blog posts?|blog articles?|articles?|blogs|product descriptions?|copywriting)\b/i],
];
const HINTS: [ProjectType, RegExp][] = [
  ["social_media", /\b(?:instagram|social media|facebook|linkedin)\b/i],
  ["photography", /\b(?:photo ?shoot|photography|photographer)\b/i],
  ["content_writing", /\bblog\b/i],
];
const LAST_HINTS: [ProjectType, RegExp][] = [
  ["website", /\b(?:site|page)\b/i],
  ["video_editing", /\bfootage\b/i],
];

/** Uses the first thing the client asks for, then falls back to hints in the whole text. */
export function detectType(text: string, found: Requirement[] = []): ProjectType {
  if (found.some((r) => r.category === "frequency")) return "social_media";
  const domains = new Map(findDomains(text).map((h) => [h.quote, h.type]));
  for (const r of found.filter((x) => x.category === "deliverable")) {
    if (domains.has(r.quote!)) return domains.get(r.quote!)!;
    if (/\bphotos?\b/i.test(r.quote!)) return "photography";
    if (/\bposts?\b/i.test(r.quote!) && !/blog/i.test(r.quote!)) return "social_media";
    const type = TYPES.find(([, pattern]) => pattern.test(r.quote!))?.[0];
    if (type) return type;
  }
  const first = (list: [ProjectType, RegExp][]) => list.find(([, pattern]) => pattern.test(text))?.[0];
  return first(HINTS) ?? hintDomain(text) ?? first([...LAST_HINTS, ...TYPES]) ?? "other";
}

const WHO = ["The client", "The freelancer"];

const deadline = item("deadline", "Deadline", "dealbreaker", /\b(?:deadline|due date|launch date)\b/i, "What exact delivery date do you need?", "date");
const revisions = item("revisions", "Revision limit", "important", /\brevisions?\b/i, "How many rounds of changes are included?", "number", "revision_limit");
const acceptance = item("acceptance", "Acceptance criteria", "later", /\b(?:approve|sign[- ]off)\b/i, "How will you check that the work is finished?");
const budget = item("budget", "Budget", "dealbreaker", /\bbudget\b/i, "What is the most you want to spend?", "number");
const audience = item("audience", "Target audience", "important", /\b(?:audience|for (?:kids|children|students|women|men|teenagers))\b/i, "Who is it for?");

const RUBRICS: Record<ProjectType, Item[]> = {
  ...(Object.fromEntries(DOMAIN_TYPES.map((t) => [t, DOMAINS[t].items])) as Record<ProjectDomain, Item[]>),
  website: [
    item("page_count", "Page count", "dealbreaker", NEVER, "How many pages in total?", "number"),
    item("page_names", "Page names", "important", NEVER, "Which pages do you need?", "text", "page"),
    item("functionality", "Required functions", "important", NEVER, "What should visitors be able to do on the website?", "text", "feature"),
    item("content", "Page text", "dealbreaker", /\b(?:text|content|copy|writing)\b/i, "Who writes the text for the pages?", WHO, "content_ownership"),
    item("hosting", "Domain and hosting", "important", /\b(?:domain|hosting)\b/i, "Who buys and renews the domain and hosting?", WHO, "domain_hosting"),
    item("design", "Design preference", "important", /\b(?:colou?rs?|styles?|theme|fonts?|minimal)\b/i, "Which look fits best?", ["Clean and simple", "Bold and colourful", "Dark and premium", "Warm and traditional"]),
    item("responsive", "Mobile support", "important", /\b(?:mobiles?|phones?|tablets?)\b/i, "Must it work well on phones?", "yes_no", "mobile_responsive"),
    deadline, budget, revisions,
    item("maintenance", "Maintenance", "later", /\bmaint(?:ain|enance)\b/i, "Do you need updates and support after launch?", "yes_no"),
    acceptance,
  ],
  mobile_app: [
    item("platforms", "Platforms", "dealbreaker", NEVER, "Which phones should the app work on?", ["Android", "iPhone", "Both"]),
    item("auth", "Login", "dealbreaker", /\b(?:log ?in|sign ?in|sign ?up|accounts?)\b/i, "Do people need an account to use the app?", "yes_no"),
    item("roles", "User roles", "important", /\b(?:admin|roles?|staff)\b/i, "Are there different types of user, such as admin and customer?", "yes_no"),
    item("storage", "Data storage", "important", /\b(?:database|storage|cloud|save data)\b/i, "Which information must the app save?"),
    item("offline", "Offline use", "important", /\boffline\b/i, "Must it work without internet?", "yes_no"),
    item("deployment", "Store publishing", "important", /\b(?:play store|app store|publish)\b/i, "Who publishes the app in the app store?", WHO),
    deadline, budget, revisions,
    item("notifications", "Notifications", "later", /\bnotifications?\b/i, "Should the app send notifications?", "yes_no"),
    item("permissions", "Permissions", "later", /\b(?:permissions?|camera|gps|location)\b/i, "Does the app need the camera, location or contacts?"),
    acceptance,
  ],
  graphic_design: [
    item("concepts", "Concepts", "dealbreaker", /\b(?:concepts?|options)\b/i, "How many different concepts do you want to see?", "number"),
    revisions, deadline, budget, audience,
    item("brand", "Brand guidelines", "important", /\bbrand/i, "Do you already have brand colours or fonts?", "yes_no"),
    item("formats", "File formats", "important", /\bformats?\b/i, "Which file formats do you need?"),
    item("source", "Editable files", "important", /\b(?:source|editable|working) files?\b/i, "Do you need the editable files?", "yes_no"),
    item("print", "Print needs", "later", /\bprint/i, "Will it be printed?", "yes_no"),
  ],
  video_editing: [
    item("duration", "Duration", "dealbreaker", /\b(?:length|duration|short|long)\b/i, "How long should the final video be?"),
    item("footage", "Source footage", "dealbreaker", /\b(?:footage|clips?|raw)\b/i, "Who provides the footage?", WHO),
    deadline, budget, revisions,
    item("ratio", "Aspect ratio", "important", NEVER, "Which shape should the video be?", ["Vertical (9:16)", "Wide (16:9)", "Square (1:1)"]),
    item("subtitles", "Subtitles", "important", /\b(?:subtitles?|captions?)\b/i, "Do you need subtitles?", "yes_no"),
    item("style", "Editing style", "important", /\bstyles?\b/i, "Can you share a video with the style you like?"),
    item("resolution", "Resolution", "later", NEVER, "Which resolution do you need?", ["1080p", "4K"]),
    item("format", "Delivery format", "later", /\bformats?\b/i, "Which file format do you need?", ["MP4", "MOV"], "formats"),
  ],
  content_writing: [
    item("length", "Word count", "dealbreaker", NEVER, "How many words should each piece be?", "number"),
    item("topics", "Topics", "dealbreaker", /\b(?:topics?|about|subject)\b/i, "Which topics should be covered?"),
    deadline, budget, revisions, audience,
    item("tone", "Tone", "important", /\btone\b/i, "How should the writing sound?", ["Friendly", "Formal", "Persuasive"]),
    item("keywords", "Search keywords", "later", /\b(?:seo|keywords?)\b/i, "Are there search keywords to include?", "yes_no"),
  ],
  photography: [
    item("shots", "Number of photos", "dealbreaker", /\b\d+ (?:edited )?(?:photos?|images?|shots)\b/i, "How many edited photos do you need?", "number"),
    item("location", "Location", "dealbreaker", /\b(?:location|venue|studio)\b/i, "Where will the photos be taken?"),
    deadline, budget,
    item("editing", "Photo editing", "important", /\bedit/i, "Should the photos be edited?", "yes_no"),
    item("usage", "How the photos are used", "later", /\b(?:print|website|instagram)\b/i, "Where will you use the photos?"),
  ],
  social_media: [
    item("frequency", "Posting frequency", "dealbreaker", /\b(?:daily|weekly|per week|per month)\b/i, "How many posts per week?", "number"),
    item("networks", "Platforms", "dealbreaker", /\b(?:instagram|facebook|linkedin|youtube|twitter)\b/i, "Which platforms should be used?"),
    item("material", "Photos and videos", "important", /\b(?:photos?|videos?|content)\b/i, "Who provides the photos and videos?", WHO, "content_ownership"),
    item("approval", "Post approval", "important", /\bapprov/i, "Must you approve each post before it goes out?", "yes_no"),
    deadline, budget,
  ],
  other: [
    item("deliverable", "What you will receive", "dealbreaker", NEVER, "What exactly should be delivered?"),
    deadline, budget, revisions, acceptance,
  ],
};

const blank = { relatedIds: [], detectedBy: "rules" as const, needsReview: false };

/** Adds the decisions this type of project needs. Something mentioned but not decided becomes Unclear, with its quote. */
export function missing(type: ProjectType, messages: Message[], found: Requirement[]): Requirement[] {
  return RUBRICS[type].flatMap((i): Requirement[] => {
    if (found.some((r) => r.category === i.category || i.also?.includes(r.category) || (r.quote && i.mention.test(r.quote)))) return [];
    const common = { ...blank, title: i.title, category: i.category, clarificationQuestion: i.question, priority: i.priority };
    for (const m of messages) for (const c of split(m.text)) if (i.mention.test(c.text)) {
      // Larger briefs have long sentences, so only the part between the commas is quoted.
      const part = isDomain(type) ? [...c.text.matchAll(/(?:[^,]|,(?=\d))+/g)].find((x) => i.mention.test(x[0])) : undefined;
      const quote = part ? part[0].trim() : c.text, start = c.start + (part ? part.index + part[0].indexOf(quote) : 0);
      return [{ ...common, id: m.id + ":" + i.category + ":mentioned", status: "unclear", description: c.text, quote, messageId: m.id, start, end: start + quote.length }];
    }
    return [{ ...common, id: type + "." + i.key, status: "missing", description: i.title, quote: null, messageId: null, start: null, end: null }];
  });
}

const BY_QUESTION = new Map(Object.values(RUBRICS).flat().map((i) => [i.question, i]));
/** How a question should be answered. */
export const answerType = (question: string) => {
  const i = BY_QUESTION.get(question);
  return i && { type: i.type, options: i.options };
};
