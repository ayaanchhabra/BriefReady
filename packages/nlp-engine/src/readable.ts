import type { Message } from "@briefready/types";

/** The text with our own questions blanked out. It keeps its length, so every position stays right. */
export function readable(m: Message): string {
  let text = m.text;
  for (const words of m.ours ?? []) {
    const at = words ? text.indexOf(words) : -1;
    if (at >= 0) text = text.slice(0, at) + words.replace(/[^\n]/g, " ") + text.slice(at + words.length);
  }
  return text;
}
