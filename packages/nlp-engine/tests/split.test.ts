import { expect, test } from "vitest";
import { split } from "../src";

const parts = (text: string) => split(text).map((c) => c.text);

test("splits the bakery request", () => {
  expect(parts("Need a modern website for my bakery. It should have a menu page and a contact form. I'll send the photos. Need it ASAP."))
    .toEqual(["Need a modern website for my bakery", "It should have a menu page", "a contact form", "I'll send the photos", "Need it ASAP"]);
});

test("splits Hinglish without punctuation", () => {
  expect(parts("website chahiye aur logo bhi lekin budget kam hai"))
    .toEqual(["website chahiye", "logo bhi", "budget kam hai"]);
});

test("keeps offsets with emoji, line breaks and bullets", () => {
  const text = "Hi \u{1F44B}\r\n- menu page \u{1F35E} contact form";
  expect(parts(text)).toEqual(["Hi", "menu page", "contact form"]);
  for (const c of split(text)) expect(text.slice(c.start, c.end)).toBe(c.text);
});

test("handles empty input", () => {
  expect(split("")).toEqual([]);
});
