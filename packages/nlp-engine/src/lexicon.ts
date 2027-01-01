import type { Question } from "@briefready/types";

export interface Vague {
  pattern: RegExp; category: string; reason: string; question: string; type: Question["type"]; options?: string[];
  interpretations: string[]; consequences: string[]; decisions: string[];
}
type Rest = Omit<Vague, "pattern" | "category" | "type"> & { type?: Vague["type"] };
const v = (words: string, category: string, rest: Rest): Vague =>
  ({ type: "single", ...rest, category, pattern: new RegExp("(?<![\\p{L}\\p{N}])(?:" + words + ")(?![\\p{L}\\p{N}])", "giu") });

const LOOKS = ["Clean and simple", "Bold and colourful", "Dark and premium", "Warm and traditional"];

/** Words that sound clear but can mean several things. Interpretations are suggestions, never facts. */
export const VAGUE: Vague[] = [
  v("modern|stylish|trendy", "design", {
    reason: "Everyone pictures a different style.", question: "Which look fits best?", options: LOOKS,
    interpretations: ["Clean and plain, with lots of space", "Bold colours and movement"], consequences: ["The design may be redone"], decisions: ["Colours", "Fonts", "Layout"] }),
  v("professional|premium|classy|elegant", "design", {
    reason: "It describes a feeling, not a design.", question: "Which look fits best?", options: LOOKS,
    interpretations: ["Formal and plain", "Expensive looking"], consequences: ["The design may be redone"], decisions: ["Colours", "Fonts", "Photo quality"] }),
  v("accha sa|achha sa|acha sa|badhiya|nice|good looking|beautiful|attractive", "design", {
    reason: "Good taste is different for each person.", question: "Can you share one or two examples you like?", type: "text",
    interpretations: ["Clean and plain", "Bright and decorated"], consequences: ["The design may be redone"], decisions: ["Example designs"] }),
  v("user[- ]friendly|easy to use", "design", {
    reason: "There is no way to check it yet.", question: "Who will use it, and what must they be able to do easily?", type: "text",
    interpretations: ["Few steps", "Large text and buttons", "Help and instructions"], consequences: ["Screens may be redone"], decisions: ["Main users", "Main tasks"] }),
  v("responsive|mobile[- ]friendly", "mobile_responsive", {
    reason: "It does not say which devices matter.", question: "Which devices must it work well on?", options: ["Phones and computers", "Phones, tablets and computers", "Mostly phones"],
    interpretations: ["Works on phones and computers", "Designed for phones first"], consequences: ["Extra layout and testing work"], decisions: ["Devices", "Screen sizes"] }),
  v("simple sa|simple si|simple|basic|normal sa", "constraint", {
    reason: "It could mean a plain look or fewer features.", question: "What does simple mean here?", options: ["Fewer features", "A plain look", "Both"],
    interpretations: ["Fewer features", "A plain look"], consequences: ["Expected features may be left out"], decisions: ["Feature list", "Design"] }),
  v("asap|as soon as possible|quickly|quick|urgent(?:ly)?|jaldi se|jaldi|turant", "deadline", {
    reason: "It is not a date.", question: "What exact delivery date do you need?", type: "date",
    interpretations: ["Within a few days", "Within a few weeks"], consequences: ["Each side may plan for a different date"], decisions: ["Delivery date", "What must be ready first"] }),
  v("affordable|cheap|low budget|budget[- ]friendly|sasta|sasti|reasonable(?: price)?|too expensive|zyada paise nahin?", "budget", {
    reason: "No amount is given.", question: "What is the most you want to spend?", type: "number",
    interpretations: ["The lowest price", "Good value for the work"], consequences: ["The quote may be rejected"], decisions: ["Budget", "What to leave out"] }),
  v("secure|safe", "constraint", {
    reason: "It does not say what needs protecting.", question: "What needs to be protected?", type: "text",
    interpretations: ["A secure connection", "Accounts, private data and backups"], consequences: ["Extra security work"], decisions: ["Login", "Data storage", "Backups"] }),
  v("fast|smooth", "constraint", {
    reason: "No speed is given.", question: "How will you check that it is fast enough?", type: "text",
    interpretations: ["Loads in a few seconds", "Feels quick on slow internet"], consequences: ["Disagreement at handover"], decisions: ["Speed target"] }),
  v("(?:go |going |goes |make (?:it|this|us) )?viral", "measure", {
    reason: "Nobody can promise it, and no number is given.", question: "Which number would make you happy, such as views, followers or sales?", type: "text",
    interpretations: ["Many views in a few days", "More followers", "More sales"], consequences: ["Disagreement about whether it worked"], decisions: ["Target number", "How it is counted"] }),
  v("(?:similar to|just like|same as|like) (?:amazon|flipkart|uber|zomato|swiggy|airbnb|instagram|netflix|youtube|myntra)|similar to [\\p{L}\\p{N}]+|[\\p{L}\\p{N}]+ (?:jaisa|jaisi|jaise)", "constraint", {
    reason: "A large product has far more parts than a first version needs.", question: "Which exact parts do you want to be similar?", type: "text",
    interpretations: ["The look only", "Some of the features", "Most of the features"], consequences: ["The project may become very large"], decisions: ["Feature list", "Design"] }),
];

export function findVague(text: string) {
  return VAGUE.flatMap((entry) =>
    [...text.matchAll(entry.pattern)].map((m) => ({ phrase: m[0], start: m.index, end: m.index + m[0].length, entry })));
}
