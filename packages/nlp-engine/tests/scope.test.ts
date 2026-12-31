import { expect, test } from "vitest";
import { analyze } from "../src";

const found = (text: string) => {
  const result = analyze([{ id: "m1", kind: "original", order: 0, text, createdAt: "2026-12-31T10:00:00Z" }]);
  for (const r of result.requirements) if (r.quote) expect(text.slice(r.start!, r.end!)).toBe(r.quote);
  return result.requirements.filter((r) => r.quote).map((r) => [r.category, r.status, r.quote]);
};

test("Hinglish: nahi only covers its own part", () => {
  const got = found("mujhe jaldi ek simple sa website chahiye, online payment nahi chahiye");
  expect(got).toContainEqual(["deliverable", "confirmed", "website"]);
  expect(got).toContainEqual(["deadline", "unclear", "jaldi"]);
  expect(got).toContainEqual(["constraint", "unclear", "simple sa"]);
  expect(got).toContainEqual(["exclusion", "confirmed", "online payment nahi chahiye"]);
  expect(got).toHaveLength(4);
});

test("a list after no stays excluded", () => {
  expect(found("No login, payments, chat")).toEqual([["exclusion", "confirmed", "No login, payments, chat"]]);
});

test("a new statement after no is kept", () => {
  const got = found("No login, I need a contact form");
  expect(got).toContainEqual(["exclusion", "confirmed", "No login"]);
  expect(got).toContainEqual(["feature", "confirmed", "contact form"]);
});

test("a list before nahi is unclear, never confirmed", () => {
  expect(found("login, payment nahi chahiye").filter(([, status, quote]) => status === "confirmed" && quote === "login")).toEqual([]);
});

test("maybe does not hide the rest", () => {
  const got = found("Need a website, maybe booking later");
  expect(got).toContainEqual(["deliverable", "confirmed", "website"]);
  expect(got).toContainEqual(["constraint", "unclear", "maybe booking later"]);
});

test("conditions and trailing doubts confirm nothing", () => {
  for (const text of ["Add login, if the budget allows", "Need booking, maybe later", "agar budget ho, chat chahiye"])
    expect(found(text).filter(([, status]) => status === "confirmed")).toEqual([]);
});
