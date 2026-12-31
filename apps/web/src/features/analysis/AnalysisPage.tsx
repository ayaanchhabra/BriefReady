import {
  PROJECT_TYPE_LABELS,
  TO_BE_CONFIRMED,
  type Priority,
  type ProjectType,
  type Question,
  type Requirement,
  type Status,
} from "@briefready/shared";
import { Copy, Filter } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Badge,
  Button,
  Card,
  Drawer,
  EmptyState,
  Select,
  StatusBadge,
  Tabs,
  useToast,
} from "@/components/ui";
import { HighlightedSource } from "./HighlightedSource";
import { previewAnalyze } from "./lib/previewAnalyze";
import { loadSession, saveSession, type AnalysisSession } from "./session";

const STATUS_FILTERS: { id: "all" | Status; label: string }[] = [
  { id: "all", label: "All" },
  { id: "confirmed", label: "Confirmed" },
  { id: "unclear", label: "Unclear" },
  { id: "missing", label: "Missing" },
];

export function AnalysisPage() {
  const toast = useToast();
  const stored = loadSession();
  const [session, setSession] = useState<AnalysisSession | null>(stored);
  const [filter, setFilter] = useState<"all" | Status>("all");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState("source");
  const [riskOpen, setRiskOpen] = useState(false);

  const result = session?.result;
  const messages = session?.messages ?? [];
  const original = messages.find((m) => m.kind === "original");

  const visible = useMemo(() => {
    if (!result) return [];
    return result.requirements.filter((r) => (filter === "all" ? true : r.status === filter));
  }, [filter, result]);

  const active = result?.requirements.find((r) => r.id === activeId) ?? null;
  const activeMessage = active?.messageId ? messages.find((m) => m.id === active.messageId) : original;
  const ambiguity = result?.ambiguities.find((a) => a.requirementId === activeId);

  function persist(next: AnalysisSession) {
    setSession(next);
    saveSession(next);
  }

  function changeType(next: ProjectType) {
    if (!session) return;
    const resultNext = previewAnalyze(session.messages, {
      projectType: next,
      sampleId: session.sampleId,
      mode: session.result.mode,
    });
    persist({ ...session, projectTypeOverride: next, result: { ...resultNext, mode: session.result.mode } });
  }

  function setStatus(req: Requirement, status: Status) {
    if (!session) return;
    if (status === "confirmed" && (!req.quote || !req.messageId || req.start == null || req.end == null)) {
      toast("Cannot confirm without a verified source quotation.");
      return;
    }
    persist({
      ...session,
      result: {
        ...session.result,
        requirements: session.result.requirements.map((r) =>
          r.id === req.id ? { ...r, status, detectedBy: "user", needsReview: status === "confirmed" ? r.needsReview : false } : r,
        ),
      },
    });
  }

  function updateQuestion(q: Question, patch: Partial<Question>) {
    if (!session) return;
    persist({
      ...session,
      result: {
        ...session.result,
        questions: session.result.questions.map((item) => (item.id === q.id ? { ...item, ...patch } : item)),
      },
    });
  }

  function moveQuestion(id: string, dir: -1 | 1) {
    if (!session) return;
    const list = [...session.result.questions].sort((a, b) => a.order - b.order);
    const i = list.findIndex((q) => q.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= list.length) return;
    const tmp = list[i].order;
    list[i] = { ...list[i], order: list[j].order };
    list[j] = { ...list[j], order: tmp };
    persist({ ...session, result: { ...session.result, questions: list } });
  }

  async function copyQuestions() {
    const lines = (result?.questions ?? [])
      .filter((q) => q.state !== "removed")
      .sort((a, b) => a.order - b.order)
      .map((q, i) => `${i + 1}. [${q.priority}] ${q.text}`)
      .join("\n");
    await navigator.clipboard.writeText(lines || "No open questions.");
    toast("Questions copied");
  }

  if (!session || !result || !original) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <EmptyState title="No analysis yet" body="Paste a client request on the home page and run Analyse Request." />
        <Link to="/" className="mt-4 inline-block text-sm text-accent">
          Go to home
        </Link>
      </div>
    );
  }

  const counts = {
    confirmed: result.requirements.filter((r) => r.status === "confirmed").length,
    unclear: result.requirements.filter((r) => r.status === "unclear").length,
    missing: result.requirements.filter((r) => r.status === "missing").length,
  };

  const sourcePanel = (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-2xl">Source</h2>
        <Badge tone="accent">{result.mode === "sample" ? "Sample mode" : result.mode === "deep" ? "Deep Check" : result.mode === "hybrid" ? "Hybrid" : "Quick Check"}</Badge>
      </div>
      <p className="text-xs text-muted">Original wording is never modified. Highlights are evidence spans, not edits.</p>
      <Card>
        <p className="text-xs font-medium uppercase tracking-wide text-muted">Original request</p>
        <div className="mt-2">
          <HighlightedSource message={original} requirements={result.requirements} activeId={activeId} onSelect={setActiveId} />
        </div>
      </Card>
      {messages
        .filter((m) => m.kind !== "original")
        .map((m) => (
          <Card key={m.id}>
            <p className="text-xs font-medium uppercase tracking-wide text-muted">
              {m.kind === "reply" ? `Reply #${m.order}` : "Change request"}
            </p>
            <div className="mt-2">
              <HighlightedSource message={m} requirements={result.requirements} activeId={activeId} onSelect={setActiveId} />
            </div>
          </Card>
        ))}
      {active && active.quote && activeMessage && active.start != null && active.end != null ? (
        <Card className="text-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">Surrounding source · {activeMessage.kind === "original" ? "Original request" : activeMessage.kind === "reply" ? `Reply #${activeMessage.order}` : "Change request"}</p>
          <p className="mt-2 whitespace-pre-wrap text-muted">
            {activeMessage.text.slice(Math.max(0, active.start - 80), active.start)}
            <mark className="evidence-mark is-active">{active.quote}</mark>
            {activeMessage.text.slice(active.end, Math.min(activeMessage.text.length, active.end + 80))}
          </p>
          <p className="mt-2 text-xs text-muted">A valid quotation can still be misread. Correct the classification if needed.</p>
        </Card>
      ) : null}
    </div>
  );

  const analysisPanel = (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-display text-2xl">Analysis</h2>
        <span className="text-sm text-confirmed">{counts.confirmed} confirmed</span>
        <span className="text-sm text-unclear">{counts.unclear} unclear</span>
        <span className="text-sm text-missing">{counts.missing} missing</span>
      </div>
      <label className="block text-sm">
        Project category
        <Select className="mt-1" value={result.projectType} onChange={(e) => changeType(e.target.value as ProjectType)}>
          {(Object.entries(PROJECT_TYPE_LABELS) as [ProjectType, string][]).map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </Select>
      </label>
      <div className="flex flex-wrap gap-1" role="group" aria-label="Status filter">
        <Filter size={16} className="mt-2 text-muted" />
        {STATUS_FILTERS.map((f) => (
          <Button key={f.id} variant={filter === f.id ? "primary" : "secondary"} className="px-3 py-1 text-xs" onClick={() => setFilter(f.id)}>
            {f.label}
          </Button>
        ))}
      </div>

      <div className="space-y-3" data-readiness-slot>
        {visible.length === 0 ? <EmptyState title="Nothing in this filter" body="Try another status, or go back and analyse a request." /> : null}
        {visible.map((req) => (
          <article
            key={req.id}
            onMouseEnter={() => setActiveId(req.id)}
            className={`w-full rounded-2xl border p-4 text-left ${activeId === req.id ? "border-accent" : "border-line"} bg-[var(--card)]`}
          >
            <button type="button" className="w-full text-left" onClick={() => setActiveId(req.id)} aria-expanded={activeId === req.id}>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={req.status} />
              {req.needsReview ? <Badge tone="unclear">Needs review</Badge> : null}
              <span className="text-xs text-muted">{req.detectedBy}</span>
              <PriorityChip priority={req.priority} />
            </div>
            <h3 className="mt-2 font-medium">{req.title}</h3>
            <p className="mt-1 text-sm text-muted">{req.description}</p>
            {req.status === "missing" ? <p className="mt-2 text-sm font-medium">{TO_BE_CONFIRMED}</p> : null}
            {req.quote ? <p className="mt-2 font-mono text-xs">“{req.quote}”</p> : null}
            </button>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="secondary" className="px-2 py-1 text-xs" onClick={() => setStatus(req, "confirmed")}>
                Mark confirmed
              </Button>
              <Button variant="secondary" className="px-2 py-1 text-xs" onClick={() => setStatus(req, "unclear")}>
                Mark unclear
              </Button>
              <Button variant="secondary" className="px-2 py-1 text-xs" onClick={() => setStatus(req, "missing")}>
                Mark missing
              </Button>
            </div>
          </article>
        ))}
      </div>

      {result.contradictions.length > 0 ? (
        <Card>
          <h3 className="font-display text-xl">Contradictions</h3>
          <p className="mt-1 text-sm text-muted">Both quotes are shown. BriefReady does not pick a winner.</p>
          {result.contradictions.map((c) => (
            <div key={c.id} className="mt-3 grid gap-3 sm:grid-cols-2">
              <QuoteBox label="Statement A" quote={c.evidenceA.quote} />
              <QuoteBox label="Statement B" quote={c.evidenceB.quote} />
              <p className="sm:col-span-2 text-sm">{c.explanation}</p>
            </div>
          ))}
        </Card>
      ) : null}

      {ambiguity ? (
        <Card>
          <h3 className="font-display text-xl">Ambiguity</h3>
          <p className="mt-2 text-sm">
            Phrase: <strong>{ambiguity.phrase}</strong>
          </p>
          <p className="mt-1 text-sm text-muted">{ambiguity.reason}</p>
          <List title="Possible interpretations (suggestions only)" items={ambiguity.interpretations} />
          <List title="Potential consequences" items={ambiguity.consequences} />
          <List title="Related decisions" items={ambiguity.relatedDecisions} />
          <List title="Questions" items={ambiguity.questions} />
        </Card>
      ) : null}

      <Card>
        <div className="flex items-center justify-between">
          <h3 className="font-display text-xl">Clarification questions</h3>
          <Button variant="secondary" onClick={copyQuestions}>
            <Copy size={14} /> Copy
          </Button>
        </div>
        <ul className="mt-3 space-y-3">
          {result.questions
            .filter((q) => q.state !== "removed")
            .sort((a, b) => a.order - b.order)
            .map((q) => (
              <li key={q.id} className="rounded-xl border border-line p-3">
                <button type="button" className="mb-2 text-left text-xs text-accent underline" onClick={() => setActiveId(q.requirementId)}>
                  View related requirement
                </button>
                <div className="flex flex-wrap items-center gap-2">
                  <PriorityChip priority={q.priority} />
                  <span className="text-xs text-muted">{q.state}</span>
                </div>
                <textarea
                  aria-label="Edit clarification question"
                  className="mt-2 w-full rounded-lg border border-line bg-transparent p-2 text-sm"
                  value={q.text}
                  onChange={(e) => updateQuestion(q, { text: e.target.value })}
                />
                {q.type === "yes_no" ? (
                  <div className="mt-2 flex gap-3 text-sm">
                    {(["Yes", "No", "Unsure"] as const).map((answer) => <label key={answer} className="flex items-center gap-2"><input type="radio" name={`answer-${q.id}`} checked={q.answer === answer} onChange={() => updateQuestion(q, { answer, state: "answered" })} />{answer}</label>)}
                  </div>
                ) : q.type === "single" ? (
                  <div className="mt-2 space-y-2 text-sm">
                    {[...(q.options ?? []), "Something else", "Unsure"].map((option) => <label key={option} className="flex items-center gap-2"><input type="radio" name={`answer-${q.id}`} checked={q.answer === option} onChange={() => updateQuestion(q, { answer: option, state: "answered" })} />{option}</label>)}
                    {q.answer === "Something else" ? <input aria-label="Other answer" className="w-full rounded-lg border border-line bg-transparent p-2 text-sm" placeholder="Enter another answer" onChange={(e) => updateQuestion(q, { answer: e.target.value, state: e.target.value ? "answered" : "open" })} /> : null}
                  </div>
                ) : q.type === "dropdown" ? (
                  <div className="mt-2 space-y-2">
                    <Select aria-label="Answer clarification question" value={q.answer ?? ""} onChange={(e) => updateQuestion(q, { answer: e.target.value, state: e.target.value ? "answered" : "open" })}>
                      <option value="">Choose an answer…</option>
                      {(q.options ?? []).map((option) => <option key={option} value={option}>{option}</option>)}
                      <option value="Something else">Something else</option>
                      <option value="Unsure">Unsure</option>
                    </Select>
                    {q.answer === "Something else" ? <input aria-label="Other answer" className="w-full rounded-lg border border-line bg-transparent p-2 text-sm" placeholder="Enter another answer" onChange={(e) => updateQuestion(q, { answer: e.target.value, state: e.target.value ? "answered" : "open" })} /> : null}
                  </div>
                ) : q.type === "date" ? (
                  <input aria-label="Answer date" type="date" className="mt-2 rounded-lg border border-line bg-transparent p-2 text-sm" value={q.answer ?? ""} onChange={(e) => updateQuestion(q, { answer: e.target.value, state: e.target.value ? "answered" : "open" })} />
                ) : q.type === "number" ? (
                  <input aria-label="Answer number" type="number" className="mt-2 rounded-lg border border-line bg-transparent p-2 text-sm" value={q.answer ?? ""} onChange={(e) => updateQuestion(q, { answer: e.target.value, state: e.target.value ? "answered" : "open" })} />
                ) : (
                  <textarea aria-label="Answer clarification question" className="mt-2 w-full rounded-lg border border-line bg-transparent p-2 text-sm" placeholder="Enter an answer…" value={q.answer ?? ""} onChange={(e) => updateQuestion(q, { answer: e.target.value, state: e.target.value.trim() ? "answered" : "open" })} />
                )}
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button variant="ghost" className="px-2 py-1 text-xs" onClick={() => moveQuestion(q.id, -1)}>
                    Up
                  </Button>
                  <Button variant="ghost" className="px-2 py-1 text-xs" onClick={() => moveQuestion(q.id, 1)}>
                    Down
                  </Button>
                  <Button
                    variant="ghost"
                    className="px-2 py-1 text-xs"
                    onClick={() => updateQuestion(q, { state: q.state === "answered" ? "open" : "answered" })}
                  >
                    {q.state === "answered" ? "Mark open" : "Mark answered"}
                  </Button>
                  <Button variant="ghost" className="px-2 py-1 text-xs" onClick={() => updateQuestion(q, { state: "removed" })}>
                    Remove
                  </Button>
                </div>
              </li>
            ))}
        </ul>
      </Card>

      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => setRiskOpen(true)}>
          Private risk radar
        </Button>
        <div data-readiness-slot className="rounded-xl border border-dashed border-line px-3 py-2 text-xs text-muted">
          Readiness indicator slot — Person D
        </div>
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <div className="mb-4 lg:hidden">
        <Tabs
          tabs={[
            { id: "source", label: "Source" },
            { id: "analysis", label: "Analysis" },
          ]}
          value={mobileTab}
          onChange={setMobileTab}
        />
      </div>
      <div className="hidden grid-cols-2 gap-8 lg:grid">
        {sourcePanel}
        {analysisPanel}
      </div>
      <div className="lg:hidden">{mobileTab === "source" ? sourcePanel : analysisPanel}</div>

      <Drawer open={riskOpen} title="Private risk radar" onClose={() => setRiskOpen(false)}>
        <p className="text-sm text-muted">Freelancer-only. This analysis is not part of the client brief. Person D owns the full radar; this slot lists ambiguous items only.</p>
        <ul className="mt-4 space-y-3">
          {result.requirements
            .filter((r) => r.status === "unclear")
            .map((r) => (
              <li key={r.id} className="rounded-xl border border-line p-3 text-sm">
                <p className="font-medium">{r.title}</p>
                {r.quote ? <p className="mt-1 font-mono text-xs">“{r.quote}”</p> : null}
                <p className="mt-1 text-muted">{r.description}</p>
                <p className="mt-2 text-xs">No costs, hours, or probabilities are invented.</p>
              </li>
            ))}
        </ul>
      </Drawer>
    </div>
  );
}

function PriorityChip({ priority }: { priority: Priority }) {
  const label = priority === "dealbreaker" ? "Dealbreaker" : priority === "important" ? "Important" : "Can decide later";
  return <Badge tone={priority === "dealbreaker" ? "missing" : priority === "important" ? "unclear" : "neutral"}>{label}</Badge>;
}

function QuoteBox({ label, quote }: { label: string; quote: string }) {
  return (
    <div className="rounded-xl bg-line/40 p-3 text-sm">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 font-mono">“{quote}”</p>
    </div>
  );
}

function List({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="mt-3">
      <p className="text-xs font-medium uppercase tracking-wide text-muted">{title}</p>
      <ul className="mt-1 list-disc pl-5 text-sm">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}
