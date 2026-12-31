export interface Vague {
  pattern: RegExp; category: string; reason: string; question: string;
  interpretations: string[]; consequences: string[]; decisions: string[];
}
const v = (words: string, category: string, reason: string, question: string,
  interpretations: string[], consequences: string[], decisions: string[]): Vague =>
  ({ pattern: new RegExp("\\b(?:" + words + ")\\b", "gi"), category, reason, question, interpretations, consequences, decisions });

export const VAGUE: Vague[] = [
  v("modern|professional|accha sa", "design", "Style taste differs", "Which example designs do you like?", ["Minimal", "Bold"], ["Design rework"], ["Colours", "Fonts"]),
  v("simple sa|simple|basic", "constraint", "Scope is unclear", "Which features must be included?", ["Fewest features", "Plain look"], ["Missing features"], ["Feature list"]),
  v("asap|quickly|jaldi", "deadline", "No date is given", "What exact delivery date?", ["Within days", "Within weeks"], ["Missed deadline"], ["Launch scope"]),
  v("affordable|cheap", "budget", "No amount is given", "What is your budget range?", ["Low cost", "Good value"], ["Price dispute"], ["Scope"]),
  v("secure", "constraint", "Security level is unknown", "What data must be protected?", ["HTTPS only", "Accounts and encryption"], ["Extra work"], ["Login", "Data storage"]),
  v("responsive|user[- ]friendly", "design", "No measurable target", "Which devices and users matter most?", ["Phone first", "All screens"], ["Rework"], ["Devices"]),
  v("similar to \\w+|like amazon", "constraint", "Unclear which part to copy", "Which exact features do you mean?", ["Look", "Features"], ["Very large scope"], ["Feature list"]),
];

export function findVague(text: string) {
  return VAGUE.flatMap((entry) =>
    [...text.matchAll(entry.pattern)].map((m) => ({ phrase: m[0], start: m.index, end: m.index + m[0].length, entry })));
}
