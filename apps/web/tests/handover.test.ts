import { analyze } from "@briefready/nlp-engine";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { needsAi, unclearWords } from "../src/features/analysis/askDeepCheck";
import { useHandover } from "../src/features/analysis/handover";
import { configureStore, useBrief } from "../src/store";

configureStore({ analyze });
const p = () => useBrief.getState().project!;
const reply = (status: number, body: unknown) => Response.json(body, { status });
const good = () => reply(200, { requirements: [], ambiguities: [], questions: [], contradictions: [] });
const fetched = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", fetched.mockReset());
  useHandover.getState().stop();
  useBrief.getState().startProject("Need a modern website.");
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

test("an unclear word asks for the AI, a clear request does not", () => {
  expect(unclearWords(p())).toEqual(["“modern”"]);
  expect(needsAi(p())).toBe(true);
  useBrief.getState().startProject("Need a website with 5 pages.");
  expect(needsAi(p())).toBe(false);
});

test("a busy free plan is tried again after a minute", async () => {
  fetched.mockResolvedValueOnce(reply(429, { error: "busy" })).mockResolvedValueOnce(good());
  const sent = useHandover.getState().send(p());
  await vi.advanceTimersByTimeAsync(1000);
  expect(useHandover.getState().step).toBe("waiting");
  expect(fetched).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(60000);
  await sent;
  expect(useHandover.getState().step).toBe("done");
  expect(p().deep).toBeTruthy();
});

test("nothing more is sent once the message was removed", async () => {
  fetched.mockResolvedValue(reply(429, { error: "busy" }));
  const sent = useHandover.getState().send(p());
  await vi.advanceTimersByTimeAsync(1000);
  useBrief.getState().resetProject();
  await vi.advanceTimersByTimeAsync(120000);
  await sent;
  expect(fetched).toHaveBeenCalledTimes(1);
  expect(useHandover.getState().step).toBe("idle");
});

test("other errors are shown and not repeated", async () => {
  fetched.mockResolvedValue(reply(503, { error: "Not set up." }));
  await useHandover.getState().send(p());
  expect(useHandover.getState()).toMatchObject({ step: "error", text: "Not set up." });
  expect(fetched).toHaveBeenCalledTimes(1);
});
