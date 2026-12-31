import { analyze } from "@briefready/nlp-engine";
import { SAMPLE_REQUESTS } from "@briefready/shared";
import { expect, test } from "vitest";
import { encode, readHash } from "../src/features/checkin/link";
import { buildDisputes } from "../src/features/disputes/templates";
import { compare } from "../src/features/expectations/match";
import { buildScenarios } from "../src/features/expectations/scenarios";
import { buildModel } from "../src/features/literal-build/buildModel";
import { configureStore, useBrief } from "../src/store";

configureStore({ analyze });
const start = (text: string) => { useBrief.getState().startProject(text); return useBrief.getState().project!; };

test("Literal Build draws only what is proven, and keeps exclusions apart", () => {
  const p = start("Need a modern website with a menu page and a contact form. No login.");
  const blocks = buildModel(p.requirements, p.messages);
  const kind = (q: string) => blocks.find((b) => b.req.quote === q)!.kind;
  expect([kind("menu page"), kind("contact form"), kind("modern")]).toEqual(["page", "form", "hole"]);
  expect(blocks.find((b) => b.req.category === "exclusion")!.kind).toBe("left_out");
  const forged = p.requirements.map((r) => (r.quote === "menu page" ? { ...r, start: r.start! + 1 } : r));
  expect(buildModel(forged, p.messages).find((b) => b.req.quote === "menu page")!.kind).toBe("hole");
});

test.each(SAMPLE_REQUESTS)("$label has scenarios with real choices, and disputes that link to open points", ({ text }) => {
  const p = start(text);
  const ids = new Set(p.requirements.map((r) => r.id));
  const scenarios = buildScenarios(p);
  expect(scenarios.length).toBeGreaterThanOrEqual(3);
  expect(new Set(scenarios.map((x) => x.id)).size).toBe(scenarios.length);
  for (const x of scenarios) { expect(ids.has(x.requirementId)).toBe(true); expect(x.options.length).toBeGreaterThan(1); }
  const disputes = buildDisputes(p);
  expect(disputes.length).toBeGreaterThanOrEqual(3);
  for (const d of disputes) if (d.requirementId) expect(ids.has(d.requirementId)).toBe(true);
});

test("a solved point leaves the disputes list", () => {
  start("Need a website for my shop.");
  expect(buildDisputes(useBrief.getState().project!).map((d) => d.key)).toContain("revision_limit");
  useBrief.getState().addReply("Two rounds of changes is fine.");
  expect(buildDisputes(useBrief.getState().project!).map((d) => d.key)).not.toContain("revision_limit");
});

test("answers are compared by meaning only when it is certain", () => {
  expect(compare({ choice: "A" }, { choice: "A" })).toBe("matching");
  expect(compare({ choice: "A" }, { choice: "B" })).toBe("conflicting");
  expect(compare({ choice: "A" }, { choice: "Unsure" })).toBe("unresolved");
  expect(compare({ choice: "A" }, undefined)).toBe("awaiting");
});

test("check-in links keep Hindi and emoji, and reject damaged data", () => {
  const replies = [{ id: "q1", question: "Kab chahiye? 🙂", answer: "अगले महीने" }];
  expect(readHash("#a=" + encode(replies))).toEqual({ kind: "reply", replies });
  expect(readHash("#a=" + encode(replies).slice(0, -9)).kind).toBe("bad");
  expect(readHash("#a=" + encode([{ id: 5 }])).kind).toBe("bad");
});
