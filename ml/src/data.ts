import { readFileSync } from "node:fs";
import type { Label } from "@briefready/nlp-engine";
import type { ProjectType } from "@briefready/types";

export interface Part { label: Label; unclear: boolean; start: number; end: number; text: string; }
export interface Sample { type: ProjectType; missing: string[]; text: string; parts: Part[]; }

/** Reads "[label]words [label?]words". The labels are removed, so the engine sees only the message. */
function parse(line: string): Sample {
  const cells = line.split(" | ");
  const [type, missing] = cells.length === 3 ? cells : ["other", ""];
  let text = "";
  const parts: Part[] = [];
  for (const m of cells.at(-1)!.matchAll(/\[([a-z]+)(\??)\]([^[]*)/g)) {
    const start = text.length;
    text += m[3];
    parts.push({ label: m[1] as Label, unclear: !!m[2], start, end: start + m[3].trimEnd().length, text: m[3].trim() });
  }
  return { type: type as ProjectType, missing: missing.split(",").map((x) => x.trim()).filter(Boolean), text, parts };
}

export const load = (name: "train" | "test") =>
  readFileSync(new URL("../data/" + name + ".txt", import.meta.url), "utf8").split(/\r?\n/).filter((l) => l.trim() && !l.startsWith("#")).map(parse);
