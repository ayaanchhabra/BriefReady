import { create } from "zustand";
import { useBrief, type Project } from "@/store";
import { askDeepCheck, DeepCheckError, readBy } from "./askDeepCheck";

const KEY = "briefready.ai";
/** True when the visitor chose to pass unclear messages to the AI without being asked each time. */
export const aiAlways = () => { try { return localStorage.getItem(KEY) === "always"; } catch { return false; } };

const WAIT_SECONDS = 60, TRIES = 3;

interface Handover {
  /** The project this state belongs to. */
  projectId: string | null;
  step: "idle" | "busy" | "waiting" | "done" | "error";
  /** Seconds left before the next try. */
  seconds: number;
  text: string;
  always: boolean;
  setAlways(on: boolean): void;
  send(p: Project): Promise<void>;
  stop(): void;
}

const explained = (p: Project | null) => p?.ambiguities.reduce((n, a) => n + a.interpretations.length, 0) ?? 0;
const found = (p: Project | null) => p?.requirements.filter((r) => r.detectedBy === "llm").length ?? 0;
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/** Lives outside the page, so the AI keeps working while the visitor looks at other pages. */
export const useHandover = create<Handover>((set, get) => {
  let run = 0;
  return {
    projectId: null, step: "idle", seconds: 0, text: "", always: aiAlways(),
    setAlways(on) {
      try { if (on) localStorage.setItem(KEY, "always"); else localStorage.removeItem(KEY); } catch { /* the choice then lasts until the page is closed */ }
      set({ always: on });
    },
    stop() { run++; set({ step: "idle", seconds: 0 }); },
    async send({ id }) {
      if (get().projectId === id && (get().step === "busy" || get().step === "waiting")) return;
      const mine = ++run;
      /** The project as it is now. Null once it was reset, replaced or stopped, so nothing more is sent. */
      const current = () => { const p = useBrief.getState().project; return mine === run && p?.id === id ? p : null; };
      for (let attempt = 1; ; attempt++) {
        const p = current();
        if (!p) { if (mine === run) set({ step: "idle" }); return; }
        set({ projectId: id, step: "busy", seconds: 0, text: "" });
        try {
          const messages = readBy(p);
          const result = await askDeepCheck(messages, p.projectType);
          const before = current();
          if (!before) { if (mine === run) set({ step: "idle" }); return; }
          useBrief.getState().addDeepCheck(result, messages.map((m) => m.id));
          const after = useBrief.getState().project;
          const points = Math.max(0, found(after) - found(before)), meanings = Math.max(0, explained(after) - explained(before));
          const parts = [points && plural(points, "new point"), meanings && `${plural(meanings, "possible meaning")} for the unclear words`].filter(Boolean);
          set({ step: "done", text: parts.length ? `The AI added ${parts.join(" and ")}. These are suggestions, so check them with your client.` : "The AI read it too and found nothing more. Ask your client about the unclear parts." });
          return;
        } catch (e) {
          if (mine !== run) return;
          if (!(e instanceof DeepCheckError && e.busy) || attempt === TRIES) { set({ step: "error", text: (e as Error).message }); return; }
          for (let s = WAIT_SECONDS; s > 0; s--) {
            set({ step: "waiting", seconds: s });
            await new Promise((done) => setTimeout(done, 1000));
            if (!current()) { if (mine === run) set({ step: "idle", seconds: 0 }); return; }
          }
        }
      }
    },
  };
});
