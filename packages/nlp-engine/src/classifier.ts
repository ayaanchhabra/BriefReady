import saved from "./weights.json";

export const LABELS = ["deliverable", "feature", "page", "content", "design", "deadline", "budget", "responsibility", "constraint", "exclusion", "none"] as const;
export type Label = (typeof LABELS)[number];
export interface Model { words: Record<string, number[]>; bias: number[]; }

/** Single words, word pairs, and pieces of 3 and 4 letters. Training uses this same function. */
export function features(text: string): string[] {
  const words = text.toLowerCase().replace(/\d+/g, "0").match(/[\p{L}\p{M}]+|0|[\u20B9$]/gu) ?? [];
  const out = new Set<string>();
  words.forEach((w, i) => {
    out.add(w);
    out.add((words[i - 1] ?? "^") + " " + w);
    const padded = "_" + w + "_";
    for (const n of [3, 4]) for (let k = 0; k + n <= padded.length; k++) out.add("#" + padded.slice(k, k + n));
  });
  return [...out];
}

/** Logistic regression: adds up the weights of the pieces it knows, then turns the sums into shares of 1. */
export function classify(text: string, model: Model): { label: Label; confidence: number } {
  const known = features(text).filter((f) => Object.hasOwn(model.words, f));
  const scale = 1 / Math.sqrt(Math.max(known.length, 1));
  const sums = model.bias.map((b, i) => b + known.reduce((sum, f) => sum + model.words[f][i], 0) * scale);
  const top = Math.max(...sums);
  const shares = sums.map((s) => Math.exp(s - top));
  const best = shares.indexOf(Math.max(...shares));
  return { label: LABELS[best], confidence: shares[best] / shares.reduce((a, b) => a + b, 0) };
}

/** Below `suggest` a guess is dropped. Below `confirm` it stays Unclear. */
export interface Classifier { model: Model; thresholds: { suggest: number; confirm: number }; }
/** Null unless `pnpm --filter ml evaluate` showed that the classifier helps. See ml/README.md. */
export const CLASSIFIER = (saved as { classifier: Classifier | null }).classifier;
