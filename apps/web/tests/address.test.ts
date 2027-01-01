import { existsSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { addressOf, isKnown, pageOf, WORKSPACE } from "../src/app/pages";

const read = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8")).rewrites as { source: string; destination: string }[];
const FILE = { home: "/index.html", start: "/start.html", workspace: "/workspace.html" };

test("Vercel opens the same HTML page that the links expect", () => {
  const rewrites = read("../vercel.json");
  expect(read("../../../vercel.json")).toEqual(rewrites);
  for (const path of ["/", "/extension", "/accuracy", "/start", "/nothing", ...WORKSPACE.map((w) => w.to)]) {
    const file = rewrites.find((r) => new RegExp(`^${r.source}$`).test(path))!.destination;
    expect([path, file]).toEqual([path, FILE[pageOf(path)]]);
    expect(existsSync(new URL(`..${file}`, import.meta.url))).toBe(true);
  }
  expect(rewrites.some((r) => new RegExp(`^${r.source}$`).test("/api/deep-check"))).toBe(false);
});

test("other spellings of an address lead to the right page", () => {
  expect(["/start/", "/start.html", "/workspace.html", "/brief/", "/brief#x", "/index.html", "/nothing"].map(addressOf)).toEqual(["/start", "/start", "/analysis", "/brief", "/brief", "/", "/"]);
});

test("an address that no page has is not treated as Home", () => {
  expect(["/", "/index.html", "/start/", "/workspace.html", "/accuracy", "/brief#x"].every(isKnown)).toBe(true);
  expect(["/nothing", "/analysis/old", "/prices"].some(isKnown)).toBe(false);
});
