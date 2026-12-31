import { expect, test } from "vitest";
import { analyze, classify, features, LABELS, type Classifier } from "../src";

const only = (label: string) => LABELS.map((l) => (l === label ? 5 : 0));
const tiny = (suggest: number, confirm: number): Classifier => ({ model: { words: { stock: only("feature"), hello: only("none") }, bias: LABELS.map(() => 0) }, thresholds: { suggest, confirm } });
const run = (classifier: Classifier | null, text = "Hello there. Stock alerts daily.") => analyze([{ id: "m1", kind: "original", order: 0, text, createdAt: "2026-12-31T10:00:00Z" }], { classifier }).requirements.filter((r) => r.detectedBy === "classifier");

test("reads words, pairs and pieces, in English and Hindi", () => {
  expect(features("Do kaam")).toEqual(expect.arrayContaining(["do", "^ do", "do kaam", "#kaa", "#_ka"]));
  expect(features("\u0915\u093E\u092E")).toContain("\u0915\u093E\u092E");
  expect(features("Rs 500")).toEqual(features("Rs 9000"));
});

test("the shares add up and the best label wins", () => {
  const got = classify("stock", tiny(0, 0).model);
  expect(got.label).toBe("feature");
  expect(got.confidence).toBeGreaterThan(0.9);
  expect(classify("something else", tiny(0, 0).model).confidence).toBeCloseTo(1 / LABELS.length);
});

test("a weak guess stays unclear, and a very weak one is dropped", () => {
  expect(run(tiny(0.5, 0.6))).toMatchObject([{ status: "confirmed", quote: "Stock alerts daily", category: "feature", needsReview: false }]);
  expect(run(tiny(0.5, 1))).toMatchObject([{ status: "unclear", needsReview: true }]);
  expect(run(tiny(1, 1))).toEqual([]);
  expect(run(null)).toEqual([]);
});

test("it never touches words that a rule already understood", () => {
  expect(run(tiny(0, 0), "No stock photos.")).toEqual([]);
});
