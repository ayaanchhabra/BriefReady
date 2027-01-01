export interface Clause { text: string; start: number; end: number; }

const BOUNDARY = /[\r\n]+|(?<!\b(?:rs|mr|dr|vs|sq|approx))(?<!^\s*\d+)[.!?\u0964]+(?=\s|$)|[;\u2022]|[\p{Extended_Pictographic}\p{Emoji_Modifier}\uFE0F\u200D]+|,?\s+(?:and|but|aur|lekin)\s+/gimu;

export function split(text: string): Clause[] {
  const clauses: Clause[] = [];
  const add = (from: number, to: number) => {
    const lead = text.slice(from, to).match(/^\s*(?:(?:[-*]|\d+[.)])\s+)?/)![0].length;
    const start = from + lead;
    const value = text.slice(start, to).trimEnd();
    if (/[\p{L}\p{N}]/u.test(value)) clauses.push({ text: value, start, end: start + value.length });
  };

  let last = 0;
  for (const match of text.matchAll(BOUNDARY)) {
    add(last, match.index);
    last = match.index + match[0].length;
  }
  add(last, text.length);
  return clauses;
}
