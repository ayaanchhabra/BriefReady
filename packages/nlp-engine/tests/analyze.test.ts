import { expect, test } from "vitest";
import { analyze } from "../src";

const run = (text: string) => analyze([{ id: "m1", kind: "original", order: 0, text, createdAt: "2026-12-31T10:00:00Z" }]);
const quotes = (text: string, status: string) => run(text).requirements.filter((r) => r.status === status).map((r) => r.quote);

test("bakery", () => {
  const text = "Need a modern website for my bakery. It should have a menu page and a contact form. I'll send the photos. Need it ASAP.";
  expect(quotes(text, "confirmed").sort()).toEqual(["I'll send the photos", "contact form", "menu page", "website"]);
  expect(quotes(text, "unclear").sort()).toEqual(["ASAP", "modern"]);
});

test("keeps exclusions and conditions", () => {
  expect(run("No online payments at launch.").requirements[0].category).toBe("exclusion");
  expect(quotes("Maybe booking later.", "confirmed")).toEqual([]);
});

test("finds a page count contradiction", () => {
  expect(run("Build a three-page website with Home, About, Services, Gallery and Contact.").contradictions).toHaveLength(1);
});

test("empty input", () => {
  expect(run("").requirements).toEqual([]);
});
