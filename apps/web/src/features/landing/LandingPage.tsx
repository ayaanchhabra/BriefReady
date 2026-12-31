import { PROJECT_TYPE_LABELS, SAMPLE_REQUESTS, type ProjectType } from "@briefready/shared";
import { AlertTriangle, Chrome, Shield } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Badge, Button, Card, ErrorState, Loading, Modal, Select } from "@/components/ui";
import { previewAnalyze } from "@/features/analysis/lib/previewAnalyze";
import { verifyEvidence } from "@briefready/shared";
import { saveSession } from "@/features/analysis/session";
import { LiveRequestInput } from "./LiveRequestInput";

const TYPES = Object.entries(PROJECT_TYPE_LABELS) as [ProjectType, string][];

export function LandingPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [text, setText] = useState("");
  const [projectType, setProjectType] = useState<ProjectType | "auto">("auto");
  const [sampleId, setSampleId] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [deepOpen, setDeepOpen] = useState(false);
  const [deepFailed, setDeepFailed] = useState<string | null>(null);
  const [extNotice, setExtNotice] = useState<string | null>(null);

  useEffect(() => {
    const transferId = params.get("ext");
    if (!transferId) return;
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
      } else {
        setExtNotice("Transfer failed. Copy the message from the extension side panel and paste it here.");
      }
    });
  }, [params]);

  function applySample(id: string) {
    const sample = SAMPLE_REQUESTS.find((s) => s.id === id);
    if (!sample) return;
    setSampleId(sample.id);
    setText(sample.text);
    setProjectType(sample.projectType);
    setError(null);
  }

  function runQuick(mode: "quick" | "sample" | "deep" | "hybrid" = "quick") {
    if (!text.trim()) {
      setError("Paste a client request, or choose a sample, before analysing.");
      return;
    }
    setBusy(true);
    setError(null);
    const messages = [
      {
        id: "msg-original",
        kind: "original" as const,
        order: 0,
        text,
        createdAt: new Date().toISOString(),
      },
    ];
    const result = previewAnalyze(messages, {
      projectType: projectType === "auto" ? undefined : projectType,
      sampleId,
      mode: sampleId && mode === "quick" ? "sample" : mode,
    });
    saveSession({
      messages,
      result,
      projectTypeOverride: projectType === "auto" ? undefined : projectType,
      sampleId,
      deepCheckNotice: deepFailed,
    });
    setBusy(false);
    navigate("/analysis");
  }

  async function runDeep() {
    setDeepOpen(false);
    if (!text.trim()) {
      setError("Paste a client request before running Deep Check.");
      return;
    }
    setBusy(true);
    setDeepFailed(null);
    const messages = [
      {
        id: "msg-original",
        kind: "original" as const,
        order: 0,
        text,
        createdAt: new Date().toISOString(),
      },
    ];
    try {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 20000);
      const res = await fetch("/api/deep-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages,
          projectType: projectType === "auto" ? undefined : projectType,
        }),
        signal: controller.signal,
      });
      window.clearTimeout(timer);
      if (!res.ok) throw new Error("Deep Check is unavailable.");
      const payload = await res.json();
      if (!payload || !Array.isArray(payload.requirements) || !Array.isArray(payload.questions) || !Array.isArray(payload.ambiguities) || !Array.isArray(payload.contradictions)) {
        throw new Error("Deep Check returned an unexpected response format.");
      }
      const local = previewAnalyze(messages, {
        projectType: projectType === "auto" ? undefined : projectType,
        sampleId,
        mode: "quick",
      });
      const deepResult = {
        projectType: payload.projectType ?? local.projectType,
        mode: "deep" as const,
        requirements: verifyEvidence(payload.requirements, messages),
        ambiguities: payload.ambiguities,
        questions: payload.questions,
        contradictions: payload.contradictions,
      };
      saveSession({
        messages,
        result: deepResult,
        projectTypeOverride: projectType === "auto" ? undefined : projectType,
        sampleId,
        deepCheckNotice: null,
      });
      setDeepFailed(null);
      setBusy(false);
      navigate("/analysis");
    } catch (error) {
      setDeepFailed(error instanceof Error ? `${error.message} Continuing with Quick Check on this device.` : "Deep Check is unavailable. Continuing with Quick Check on this device.");
      runQuick("quick");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <p className="text-xs font-medium uppercase tracking-[0.2em] text-accent">BriefReady</p>
      <h1 className="mt-2 max-w-3xl font-display text-4xl leading-tight sm:text-5xl">Discover disagreements before development begins.</h1>
      <p className="mt-4 max-w-2xl text-lg text-muted">
        Turn a vague client message into an evidence-backed brief. Confirmed items need an exact quote. Everything else stays {""}
        <span className="text-ink">To be confirmed</span>.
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
              {TYPES.map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </Select>
          </label>
          <a href="/extension" className="inline-flex items-center gap-2 text-sm text-muted hover:text-ink">
            <Chrome size={16} /> Install Chrome extension
          </a>
        </div>

        <div className="mb-3 flex items-start gap-2 rounded-xl bg-line/50 px-3 py-2 text-sm text-muted">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          Do not paste passwords, confidential files, or sensitive personal data. Quick Check stays on this device.
        </div>
        {extNotice ? <p className="mb-3 text-sm text-accent">{extNotice}</p> : null}

        <LiveRequestInput
          value={text}
          onChange={(next) => {
            setText(next);
            setSampleId(undefined);
            setError(null);
          }}
        />

        {error ? <ErrorState title="Cannot analyse yet" body={error} /> : null}
        {deepFailed ? (
          <p className="mt-3 text-sm text-unclear" role="status">
            {deepFailed}
          </p>
        ) : null}
        {busy ? <Loading label="Analysing request…" /> : null}

        <div className="mt-4 flex flex-wrap gap-3">
          <Button onClick={() => runQuick(sampleId ? "sample" : "quick")} disabled={busy}>
            Analyse Request
          </Button>
          <Button variant="secondary" onClick={() => setDeepOpen(true)} disabled={busy}>
            Deep Check (optional)
          </Button>
        </div>
        <p className="mt-2 text-xs text-muted">Analyse Request runs Quick Check: on-device, no network. Deep Check sends text to an external AI service only after you agree.</p>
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

      <Modal open={deepOpen} title="Deep Check privacy notice" onClose={() => setDeepOpen(false)}>
        <div className="space-y-3 text-sm">
          <p className="flex gap-2">
            <Shield size={16} className="mt-0.5 shrink-0" />
            Deep Check sends this project text to an external AI service. It is optional. Quick Check does not leave this device.
          </p>
          <p>Do not include secrets. Suggestions from the AI are never treated as confirmed requirements until evidence is verified.</p>
          <div className="flex gap-2">
            <Button onClick={runDeep}>I agree — run Deep Check</Button>
            <Button variant="secondary" onClick={() => setDeepOpen(false)}>
              Cancel
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
