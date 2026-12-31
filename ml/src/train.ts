// Trains the classifier on data/train.txt and saves it in ml/model.json.
// data/test.txt is never read here.
import { writeFileSync } from "node:fs";
import { classify, features, LABELS, type Model } from "@briefready/nlp-engine";
import { load, type Part } from "./data";

const ROUNDS = 300, STEP = 2, KEEP_SMALL = 0.002, FOLDS = 6;

function train(parts: Part[]): Model {
  const seen = new Map<string, number>();
  const rows = parts.map((p) => ({ y: LABELS.indexOf(p.label), f: features(p.text) }));
  for (const r of rows) for (const f of r.f) seen.set(f, (seen.get(f) ?? 0) + 1);
  const names = [...seen].filter(([, n]) => n > 1).map(([f]) => f);
  const index = new Map(names.map((f, i) => [f, i]));
  const x = rows.map((r) => r.f.flatMap((f) => index.get(f) ?? []));
  const w = names.map(() => LABELS.map(() => 0)), bias = LABELS.map(() => 0);
  // Rare labels count a little more, so "budget" is not drowned out by "feature".
  const counts = LABELS.map((_, k) => rows.filter((r) => r.y === k).length);
  const weight = counts.map((n) => Math.sqrt(rows.length / (LABELS.length * Math.max(n, 1))));

  for (let round = 0; round < ROUNDS; round++) {
    const change = names.map(() => LABELS.map(() => 0)), biasChange = LABELS.map(() => 0);
    rows.forEach((r, n) => {
      const scale = 1 / Math.sqrt(Math.max(x[n].length, 1));
      const sums = bias.map((b, k) => b + x[n].reduce((s, i) => s + w[i][k], 0) * scale);
      const top = Math.max(...sums), e = sums.map((s) => Math.exp(s - top)), all = e.reduce((a, b) => a + b, 0);
      e.forEach((v, k) => {
        const g = ((r.y === k ? 1 : 0) - v / all) * weight[r.y];
        biasChange[k] += g;
        for (const i of x[n]) change[i][k] += g * scale;
      });
    });
    bias.forEach((_, k) => (bias[k] += (STEP * biasChange[k]) / rows.length));
    w.forEach((row, i) => row.forEach((v, k) => (row[k] = v + STEP * (change[i][k] / rows.length - KEEP_SMALL * v))));
  }
  const short = (v: number) => Math.round(v * 100) / 100;
  return { words: Object.fromEntries(names.map((f, i) => [f, w[i].map(short)] as const).filter(([, v]) => v.some((n) => Math.abs(n) >= 0.05))), bias: bias.map(short) };
}

const messages = load("train");
// Cross-check: every message is judged once by a model that never saw it. The limits below come from this, not from the test data.
const judged = Array.from({ length: FOLDS }, (_, fold) => {
  const model = train(messages.filter((_, i) => i % FOLDS !== fold).flatMap((m) => m.parts));
  return messages.filter((_, i) => i % FOLDS === fold).flatMap((m) => m.parts).map((p) => ({ real: p.label, ...classify(p.text, model) }));
}).flat();
const share = (n: number, of: number) => (of ? ((100 * n) / of).toFixed(1) + "%" : "no cases");
console.log("Cross-check on " + judged.length + " parts from " + messages.length + " training messages: right label " + share(judged.filter((j) => j.label === j.real).length, judged.length));

/** The lowest limit at which enough of the suggestions are real requirements. */
const limit = (wanted: number) => {
  for (let t = 0.3; t < 0.99; t += 0.05) {
    const above = judged.filter((j) => j.label !== "none" && j.confidence >= t);
    if (above.length >= 20 && above.filter((j) => j.real === j.label).length / above.length >= wanted) return Math.round(t * 100) / 100;
  }
  return 1;
};
const thresholds = { suggest: limit(0.6), confirm: limit(0.9) };
console.log("Limits:", thresholds);
writeFileSync(new URL("../model.json", import.meta.url), JSON.stringify({ thresholds, model: train(messages.flatMap((m) => m.parts)) }) + "\n");
console.log("Saved in ml/model.json. Now run `pnpm --filter ml evaluate`. It turns the classifier on only if it helps.");
