import type { Priority, ProjectType, Requirement } from "@briefready/shared";

export function detectType(text: string): ProjectType {
  const types: [ProjectType, RegExp][] = [
    ["mobile_app", /\b(mobile app|android|ios|app)\b/i],
    ["website", /\b(website|web site|landing page)\b/i],
    ["graphic_design", /\b(logo|poster|brochure|banner|flyer)\b/i],
    ["video_editing", /\b(video|reel|footage)\b/i],
    ["social_media", /\b(instagram|social media|facebook)\b/i],
    ["content_writing", /\b(blog|article|copywriting)\b/i],
    ["photography", /\b(photoshoot|photography|photographer)\b/i],
  ];
  return types.find(([, pattern]) => pattern.test(text))?.[0] ?? "other";
}

type Item = [key: string, title: string, priority: Priority, covered: RegExp, question: string];
const deadline: Item = ["deadline", "Deadline", "dealbreaker", /\b(deadline|asap|jaldi|today|tomorrow|week|month|by \d)/i, "What exact delivery date?"];
const revisions: Item = ["revisions", "Revision limit", "important", /\brevisions?\b/i, "How many revision rounds are included?"];

const RUBRICS: Record<ProjectType, Item[]> = {
  website: [
    ["page_count", "Page count", "dealbreaker", /\b(\d+|one|two|three|four|five|six)[- ]pages?\b/i, "How many pages in total?"],
    ["content", "Page text", "dealbreaker", /\b(text|content|copy)\b/i, "Who provides the text?"],
    ["hosting", "Domain and hosting", "important", /\b(domain|hosting)\b/i, "Who handles domain and hosting?"],
    ["design", "Design preference", "important", /\b(design|modern|colou?rs?|style)\b/i, "Do you have design references?"],
    ["responsive", "Mobile support", "important", /\b(responsive|mobile|phone)\b/i, "Must it work on phones?"],
    ["maintenance", "Maintenance", "later", /\bmaintenance\b/i, "Do you need maintenance after launch?"],
    ["acceptance", "Acceptance criteria", "later", /\b(accept|approve|sign[- ]off)/i, "How will you approve the work?"],
    deadline, revisions,
  ],
  mobile_app: [
    ["platforms", "Platforms", "dealbreaker", /\b(android|ios|iphone)\b/i, "Android, iOS or both?"],
    ["auth", "Authentication", "dealbreaker", /\b(login|sign ?up|auth)/i, "Do users need to log in?"],
    ["roles", "User roles", "important", /\b(admin|roles?)\b/i, "What user roles are needed?"],
    ["permissions", "Permissions", "later", /\b(permission|camera|location)/i, "Which phone permissions are needed?"],
    ["offline", "Offline use", "important", /\boffline\b/i, "Must it work offline?"],
    ["notifications", "Notifications", "later", /\bnotif/i, "Do you need notifications?"],
    ["storage", "Data storage", "important", /\b(database|storage|cloud)\b/i, "What data must be stored?"],
    ["deployment", "Store publishing", "important", /\b(play store|app store|publish|deploy)/i, "Who publishes the app?"],
    deadline,
  ],
  graphic_design: [
    ["brand", "Brand guidelines", "important", /\bbrand/i, "Do you have brand guidelines?"],
    ["audience", "Target audience", "important", /\b(audience|customers)\b/i, "Who is the audience?"],
    ["formats", "File formats", "important", /\b(png|svg|pdf|jpe?g|format)\b/i, "Which file formats?"],
    ["source", "Source files", "important", /\bsource files?\b/i, "Do you need editable source files?"],
    ["concepts", "Concepts", "dealbreaker", /\bconcepts?\b/i, "How many concepts?"],
    ["print", "Print needs", "later", /\bprint/i, "Will it be printed?"],
    revisions, deadline,
  ],
  video_editing: [
    ["duration", "Duration", "dealbreaker", /\b\d+\s?(sec|min|second|minute)/i, "How long is the final video?"],
    ["ratio", "Aspect ratio", "important", /\b(16:9|9:16|1:1|vertical|horizontal)\b/i, "Which aspect ratio?"],
    ["resolution", "Resolution", "later", /\b(1080p?|4k|720p?)\b/i, "Which resolution?"],
    ["subtitles", "Subtitles", "important", /\b(subtitles?|captions?)\b/i, "Do you need subtitles?"],
    ["style", "Editing style", "important", /\bstyle\b/i, "What editing style?"],
    ["footage", "Source footage", "dealbreaker", /\bfootage\b/i, "Who provides the footage?"],
    ["format", "Delivery format", "later", /\b(mp4|mov|format)\b/i, "Which delivery format?"],
    deadline,
  ],
  content_writing: [["length", "Word count", "dealbreaker", /\bwords?\b/i, "How many words?"], revisions, deadline],
  photography: [["shots", "Number of photos", "dealbreaker", /\b\d+ (photos|shots)\b/i, "How many edited photos?"], deadline],
  social_media: [["frequency", "Posting frequency", "dealbreaker", /\b(daily|weekly|per week|per month)\b/i, "How many posts per week?"], deadline],
  other: [deadline],
};

export function missing(type: ProjectType, text: string): Requirement[] {
  return RUBRICS[type].filter(([, , , covered]) => !covered.test(text)).map(([key, title, priority, , question]) => ({
    id: type + "." + key, title, category: key, status: "missing", description: title,
    quote: null, messageId: null, start: null, end: null, clarificationQuestion: question,
    priority, relatedIds: [], detectedBy: "rules", needsReview: false,
  }));
}
