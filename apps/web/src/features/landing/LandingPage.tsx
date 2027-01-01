import { SAMPLE_REQUESTS, type ProjectType } from "@briefready/shared";
import { AlertTriangle, ArrowRight, Globe } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { isFreeEnter } from "@/app/pages";
import { Badge, Button, Card, ErrorState, Modal, Select } from "@/components/ui";
import { Link } from "@/components/ui/Link";
import { TypeOptions } from "@/components/ui/TypeOptions";
import { needsAi } from "@/features/analysis/askDeepCheck";
import { draft, isSaved, useBrief } from "@/store";
import { LiveRequestInput } from "./LiveRequestInput";

export function LandingPage() {
  const [params, setParams] = useSearchParams();
  const saved = useBrief((s) => s.project?.messages[0]?.text);
  const cleared = useBrief((s) => !s.project && !!s.cleared);
  const [text, setText] = useState(() => (params.has("ext") ? "" : draft.get() ?? useBrief.getState().project?.messages[0]?.text ?? ""));
  const [projectType, setProjectType] = useState<ProjectType | "auto">("auto");
  const [sampleId, setSampleId] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [replaceOpen, setReplaceOpen] = useState(false);
  const [extNotice, setExtNotice] = useState<string | null>(null);

  /** Remembers which button was pressed while the "Start a new project?" question is open. */
  const deepNext = useRef(false);
  const pulled = useRef("");
  useEffect(() => {
    const transferId = params.get("ext");
    // The extension hands the message over once, so ask once.
    if (!transferId || pulled.current === transferId) return;
    pulled.current = transferId;
    setExtNotice("Waiting for the Chrome extension to deliver the selected message. If nothing appears, copy it from the side panel.");
    const EXT_ID = "cdbffbaelpjghhgpfanhifbgnodgbodj";
    const runtime = (window as unknown as { chrome?: { runtime?: { sendMessage: (id: string, msg: unknown, cb: (res: { text?: string | null; error?: string }) => void) => void } } }).chrome?.runtime;
    if (!runtime) {
      setExtNotice("Open this page in Chrome with the BriefReady extension loaded, or paste the message.");
      return;
    }
    runtime.sendMessage(EXT_ID, { type: "BRIEFREADY_PULL", id: transferId }, (res) => {
      if (res?.text) {
        setText(res.text);
        setExtNotice("Message imported from the extension. It is not stored in the URL.");
        // The ID works only once, so a page reload must not ask for it again.
        setParams({}, { replace: true });
      } else {
        setExtNotice("Transfer failed. Copy the message from the extension side panel and paste it here.");
      }
    });
  }, [params, setParams]);

  function applySample(id: string) {
    const sample = SAMPLE_REQUESTS.find((s) => s.id === id);
    if (!sample) return;
    setSampleId(sample.id);
    setText(sample.text);
    setProjectType(sample.projectType);
    setError(null);
  }

  /** True when starting this text would replace a project that is already saved. */
  function wouldReplace() {
    const { project, cleared } = useBrief.getState(), kept = project ?? cleared;
    return !!kept && kept.messages[0]?.text !== text;
  }

  function analyse(replace = false, deep = deepNext.current) {
    deepNext.current = deep;
    if (!text.trim()) {
      setError("Paste a client request, or choose a sample, before analysing.");
      return;
    }
    if (!replace && wouldReplace()) {
      setReplaceOpen(true);
      return;
    }
    setReplaceOpen(false);
    // The same message was removed and pasted again, so its project comes back.
    if (useBrief.getState().cleared?.messages[0]?.text === text) useBrief.getState().undoReset();
    let ai = deep ? "button" : "";
    try {
      const { project, startProject, setProjectType: setType } = useBrief.getState();
      if (project?.messages[0]?.text === text) {
        if (projectType !== "auto" && projectType !== project.projectType) setType(projectType);
      } else {
        startProject(text, { projectType: projectType === "auto" ? undefined : projectType, sample: !!sampleId });
        const made = useBrief.getState().project;
        if (!ai && made && needsAi(made)) ai = "unclear";
      }
      if (!isSaved()) {
        setError("Your browser did not save this message, so the next page cannot open it. Allow this site to store data, or free some space, and try again. Your text is still here.");
        return;
      }
      draft.set(null);
      window.location.assign(ai ? `/analysis?ai=${ai}` : "/analysis");
    } catch {
      setError("This request could not be analysed. Your text is still here. Please try again.");
    }
  }

  // Closing this page must not lose a message that was not analysed yet.
  useEffect(() => { draft.set(text !== saved && text.trim() ? text : null); }, [text, saved]);

  const enter = useRef(analyse);
  enter.current = analyse;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const inText = e.key === "Enter" && !e.repeat && (e.ctrlKey || e.metaKey) && e.target instanceof HTMLTextAreaElement;
      if (document.querySelector("[role=dialog]") || !(inText || isFreeEnter(e))) return;
      e.preventDefault();
      enter.current(false, false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="max-w-3xl font-display text-4xl leading-tight">Paste your client’s message</h1>
      <p className="mt-4 max-w-2xl text-lg text-muted">
        We show what is clear, what is not clear and what is missing. No message ready? Try an example.
      </p>

      <div className="mt-6 flex flex-wrap gap-2">
        {SAMPLE_REQUESTS.map((s) => (
          <Button key={s.id} variant={sampleId === s.id ? "primary" : "secondary"} onClick={() => applySample(s.id)}>
            {s.label}
          </Button>
        ))}
      </div>
      {sampleId ? (
        <p className="mt-2 text-sm">
          <Badge tone="accent">Sample mode</Badge> Demonstration text only — not a live client.
        </p>
      ) : null}

      <Card className="mt-8">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <label className="flex-1 text-sm font-medium">
            Project category
            <Select
              className="mt-1"
              value={projectType}
              onChange={(e) => setProjectType(e.target.value as ProjectType | "auto")}
            >
              <option value="auto">Detect automatically</option>
              <TypeOptions />
            </Select>
          </label>
          <Link to="/extension" className="inline-flex items-center gap-2 text-sm text-muted hover:text-ink">
            <Globe size={16} /> Install Chrome extension
          </Link>
        </div>

        <div className="mb-3 flex items-start gap-2 rounded-xl bg-line/50 px-3 py-2 text-sm text-muted">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          Do not paste passwords, confidential files, or sensitive personal data. The first check stays on this device.
        </div>
        {extNotice ? <p className="mb-3 text-sm text-accent">{extNotice}</p> : null}

        <LiveRequestInput
          value={text}
          onChange={(next) => {
            setText(next);
            setSampleId(undefined);
            setError(null);
            // No message means nothing to build on, so every page after this one is reset too.
            if (!next.trim()) useBrief.getState().resetProject();
          }}
        />

        {cleared ? (
          <div role="status" className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-line/40 p-3 text-sm">
            <p className="min-w-0 flex-1 basis-60">The message was removed, so the pages after this one were reset. You can undo this until you analyse a new message.</p>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => { useBrief.getState().undoReset(); setText(useBrief.getState().project?.messages[0]?.text ?? ""); setSampleId(undefined); }}>Undo</Button>
              <Button variant="ghost" onClick={() => useBrief.getState().deleteProject()}>Delete for good</Button>
            </div>
          </div>
        ) : null}
        {saved !== undefined && text.trim() && text !== saved ? <p className="mt-3 text-sm text-muted">This is different from your saved project. Press Enter to start a new project with it. We ask you before the saved one is replaced.</p> : null}

        {error ? <ErrorState title="Cannot analyse yet" body={error} /> : null}

        <div className="mt-4 flex flex-wrap gap-3">
          <Button onClick={() => analyse(false, false)}>Enter <ArrowRight size={16} aria-hidden /></Button>
          <Button variant="secondary" onClick={() => analyse(false, true)}>Deep Check (optional)</Button>
        </div>
        <p className="mt-3 text-sm text-muted">Enter checks the message and opens the workspace.<span className="hidden sm:inline"> While you type, press Ctrl + Enter.</span></p>
        <p className="mt-2 text-xs text-muted">The first check runs on this device. If something is unclear to us, we offer to pass the message to an AI service. Nothing is sent before you agree.</p>
      </Card>

      <div className="mt-10 grid gap-4 sm:grid-cols-3">
        <Card>
          <h2 className="font-display text-xl">Confirmed</h2>
          <p className="mt-1 text-sm text-muted">Only wording that appears in the client message, verified character for character.</p>
        </Card>
        <Card>
          <h2 className="font-display text-xl">Unclear</h2>
          <p className="mt-1 text-sm text-muted">Words like modern or ASAP — mentioned, but open to several readings.</p>
        </Card>
        <Card>
          <h2 className="font-display text-xl">Missing</h2>
          <p className="mt-1 text-sm text-muted">Decisions the rubric still needs. Shown as To be confirmed, never guessed.</p>
        </Card>
      </div>

      <p className="mt-6 text-sm text-muted"><Link to="/accuracy" className="underline hover:text-ink">How accurate is it?</Link> See the measured results.</p>

      <Modal open={replaceOpen} title="Start a new project?" onClose={() => setReplaceOpen(false)}>
        <div className="space-y-3 text-sm">
          <p>One project is saved in this browser at a time. Starting this one deletes the saved brief, replies and history. Export the old brief first if you need it.</p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => analyse(true)}>Replace it</Button>
            <Button variant="secondary" onClick={() => { useBrief.getState().undoReset(); setReplaceOpen(false); }}>Keep the saved project</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
