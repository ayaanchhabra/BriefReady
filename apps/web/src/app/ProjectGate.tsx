import { useEffect, useState, type ReactNode } from "react";
import { loadSession } from "../features/analysis/session";
import { useBrief } from "../store";

/** The request analysed on the start page, if the store has not opened it yet. */
function newRequest() {
  const session = loadSession();
  const original = session?.messages.find((m) => m.kind === "original");
  if (!session || !original?.text.trim()) return null;
  const project = useBrief.getState().project;
  if (project && (project.messages[0]?.text === original.text || project.createdAt > original.createdAt)) return null;
  return { text: original.text, projectType: session.result.projectType };
}

/** Opens the analysed request as a project before showing the brief or scope page. */
export function ProjectGate({ children }: { children: ReactNode }) {
  const [waiting, setWaiting] = useState(newRequest);
  const project = useBrief((s) => s.project);
  const open = () => {
    if (waiting) useBrief.getState().startProject(waiting.text, { projectType: waiting.projectType });
    setWaiting(null);
  };

  useEffect(() => {
    if (waiting && !useBrief.getState().project) open();
  });

  return (
    <div className="mx-auto my-6 max-w-7xl rounded-2xl bg-slate-50 p-4 text-slate-900 sm:p-6">
      {waiting && project && (
        <div role="status" className="mb-4 rounded-lg bg-amber-50 p-4 text-sm text-amber-900">
          <p>You analysed a new request. Starting its brief replaces the project saved below.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="rounded-lg bg-slate-900 px-4 py-2 text-white" onClick={open}>Start the new brief</button>
            <button type="button" className="rounded-lg border border-slate-300 bg-white px-4 py-2" onClick={() => setWaiting(null)}>Keep this project</button>
          </div>
        </div>
      )}
      {children}
    </div>
  );
}
