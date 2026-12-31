// Compares the engines on data/test.txt and saves only what it measured.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { analyze, merge, type Classifier } from "@briefready/nlp-engine";
import type { AnalysisResult, Message } from "@briefready/types";
import { deepCheck } from "../../apps/server/src/deepCheck";
import { load, type Sample } from "./data";

const env = new URL("../../.env", import.meta.url);
if (existsSync(env)) process.loadEnvFile(env);
const samples = load("test");
const classifier = JSON.parse(readFileSync(new URL("../model.json", import.meta.url), "utf8")) as Classifier;
const messageOf = (s: Sample): Message[] => [{ id: "m1", kind: "original", order: 0, text: s.text, createdAt: "2027-01-01T09:00:00Z" }];

type Output = Pick<AnalysisResult, "requirements">;
interface Row { engine: string; confirmedPrecision: number | null; confirmedRecall: number | null; unclearPrecision: number | null; unclearRecall: number | null; missingFound: number | null; invented: number; averageMs: number }
const share = (n: number, of: number) => (of ? Math.round((1000 * n) / of) / 10 : null);

function score(engine: string, outputs: { result: Output; ms: number }[]): Row {
  const t = { confirmed: { right: 0, said: 0, hit: 0, real: 0 }, unclear: { right: 0, said: 0, hit: 0, real: 0 } };
  let gaps = 0, gapsFound = 0, invented = 0;
  outputs.forEach(({ result }, n) => {
    const s = samples[n], quoted = result.requirements.filter((r) => r.quote !== null);
    const over = (p: { start: number; end: number }, r: { start: number | null; end: number | null }) => r.start! < p.end && r.end! > p.start;
    for (const status of ["confirmed", "unclear"] as const) {
      const real = s.parts.filter((p) => p.label !== "none" && p.unclear === (status === "unclear")), said = quoted.filter((r) => r.status === status);
      t[status].real += real.length;
      t[status].hit += real.filter((p) => said.some((r) => over(p, r))).length;
      t[status].said += said.length;
      t[status].right += said.filter((r) => real.some((p) => over(p, r))).length;
    }
    invented += quoted.filter((r) => s.text.slice(r.start!, r.end!) !== r.quote || s.parts.filter((p) => over(p, r)).every((p) => p.label === "none")).length;
    const missing = new Set(result.requirements.filter((r) => r.status === "missing").map((r) => r.category));
    gaps += s.missing.length;
    gapsFound += s.missing.filter((m) => missing.has(m)).length;
  });
  return {
    engine, confirmedPrecision: share(t.confirmed.right, t.confirmed.said), confirmedRecall: share(t.confirmed.hit, t.confirmed.real),
    unclearPrecision: share(t.unclear.right, t.unclear.said), unclearRecall: share(t.unclear.hit, t.unclear.real), missingFound: share(gapsFound, gaps),
    invented, averageMs: Math.round((10 * outputs.reduce((a, o) => a + o.ms, 0)) / outputs.length) / 10,
  };
}
const timed = (run: (s: Sample) => Output) => samples.map((s) => { const start = performance.now(); const result = run(s); return { result, ms: performance.now() - start }; });
const f1 = (p: number | null, r: number | null) => (p && r ? (2 * p * r) / (p + r) : 0);

analyze(messageOf(samples[0]), { classifier: null }); // The first run also loads code, so it is not timed.
const rules = score("Our rules", timed((s) => analyze(messageOf(s), { classifier: null })));
const both = score("Our rules + classifier", timed((s) => analyze(messageOf(s), { classifier })));
const gain = [f1(both.confirmedPrecision, both.confirmedRecall) - f1(rules.confirmedPrecision, rules.confirmedRecall), f1(both.unclearPrecision, both.unclearRecall) - f1(rules.unclearPrecision, rules.unclearRecall)];
// It must help at least one status, harm neither, and not make "Confirmed" less trustworthy.
const helps = Math.max(...gain) > 0 && Math.min(...gain) >= 0 && both.confirmedPrecision! >= rules.confirmedPrecision!;
const rows = [rules, both];

let llm = "Not measured. Add GROQ_API_KEY to .env and run this again.";
if (process.env.GROQ_API_KEY) {
  const alone: { result: Output; ms: number }[] = [], hybrid: typeof alone = [];
  try {
    for (const [i, s] of samples.entries()) {
      const ask = () => deepCheck({ messages: messageOf(s), projectType: s.type }, "evaluate-" + i, { key: process.env.GROQ_API_KEY, model: process.env.GROQ_MODEL });
      let start = performance.now(), reply = await ask();
      // The free plan has a limit for each minute. Waiting is not counted in the time.
      for (let tries = 0; reply.status === 429 && tries < 3; tries++) {
        console.log("Free limit reached. Waiting one minute.");
        await new Promise((ok) => setTimeout(ok, 61000));
        start = performance.now();
        reply = await ask();
      }
      if ("error" in reply.body) throw new Error("message " + (i + 1) + ": " + reply.body.error);
      const ms = performance.now() - start;
      const joined = merge(analyze(messageOf(s), { classifier: helps ? classifier : null }), reply.body, {}, messageOf(s));
      alone.push({ result: reply.body, ms });
      hybrid.push({ result: joined, ms: performance.now() - start });
      console.log("Deep Check " + (i + 1) + " of " + samples.length);
    }
    rows.push(score("Deep Check only", alone), score("Quick Check + Deep Check", hybrid));
    llm = "Measured with " + (process.env.GROQ_MODEL || "the default model") + ".";
  } catch (e) { llm = "Not measured. It stopped at " + (e as Error).message; }
}

const report = { date: new Date().toISOString().slice(0, 10), testMessages: samples.length, testParts: samples.flatMap((s) => s.parts).length, data: "synthetic", classifierOn: helps, llm, rows };
const save = (path: string, value: unknown, space?: number) => writeFileSync(new URL(path, import.meta.url), JSON.stringify(value, null, space) + "\n");
save("../../packages/nlp-engine/src/weights.json", { classifier: helps ? classifier : null });
save("../../apps/web/src/features/accuracy/results.json", report, 2);
console.table(rows);
console.log(samples.length + " test messages, all synthetic. Classifier " + (helps ? "ON" : "OFF") + ". Deep Check: " + llm);
