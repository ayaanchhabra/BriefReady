import type { ProjectType, Status } from "@briefready/shared";
import { Copy, Filter } from "lucide-react";
import { useMemo, useState } from "react";
import { analyze, otherScript, unread } from "@briefready/nlp-engine";
import { Link } from "@/components/ui/Link";
import { Badge, Button, Card, EmptyState, Select, Tabs, useToast } from "@/components/ui";
import { TypeOptions } from "@/components/ui/TypeOptions";
import { ReadinessIndicator } from "@/features/readiness/Readiness";
import { RiskRadarDrawer } from "@/features/risk-radar/RiskRadar";
import { messageLabel, openQuestions, useBrief, type Project } from "@/store";
import { DeepCheck } from "./DeepCheck";
import { HighlightedSource } from "./HighlightedSource";
import { QuestionCard } from "./QuestionCard";
import { RequirementCard } from "./RequirementCard";

const FILTERS: ["all" | Status, string][] = [["all", "All"], ["confirmed", "Confirmed"], ["unclear", "Unclear"], ["missing", "Missing"]];
const MODE = { sample: "Sample mode", quick: "Quick Check", deep: "Deep Check", hybrid: "Quick Check + Deep Check" };

export function AnalysisPage() {
  const p = useBrief((s) => s.project);
  if (!p) return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <EmptyState title="No analysis yet" body="Paste a client request on the Start page and choose Enter." />
      <Link to="/start" className="mt-4 inline-block text-sm text-accent underline">Go to Start</Link>
    </div>
  );
  return <Workspace p={p} />;
}

function Workspace({ p }: { p: Project }) {
  const toast = useToast();
  const storageError = useBrief((s) => s.storageError);
  const [filter, setFilter] = useState<"all" | Status>("all");
  const [activeId, setActiveId] = useState<string | null>(null);
  /** Hovering highlights the words. Clicking also opens the explanation. */
  const [openId, setOpenId] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState("analysis");
  const [allQuestions, setAllQuestions] = useState(false);

  const active = p.requirements.find((r) => r.id === activeId);
  const activeMessage = p.messages.find((m) => m.id === active?.messageId);
  const ambiguity = p.ambiguities.find((a) => a.requirementId === openId);
  const visible = p.requirements.filter((r) => filter === "all" || r.status === filter);
  const count = (s: Status) => p.requirements.filter((r) => r.status === s).length;
  const conflicts = p.contradictions.filter((c) => c.state === "open");
  const open = openQuestions(p);
  const { skipped, foreign } = useMemo(() => {
    const live = p.messages.filter((m) => m.kind !== "change_request" && !p.archivedMessageIds.includes(m.id));
    // A reply that repeats or contradicts a known point adds no new point, but it was understood.
    const understood = analyze(live, { projectType: p.projectType }).requirements;
    return { skipped: unread(live, [...understood, ...p.requirements]), foreign: live.some((m) => otherScript(m.text)) };
  }, [p.messages, p.archivedMessageIds, p.projectType, p.requirements]);
  const shown = allQuestions ? open : open.slice(0, 5);

  function show(id: string) {
    setFilter("all");
    setMobileTab("analysis");
    setActiveId(id);
    setOpenId(id);
    window.setTimeout(() => document.getElementById(`req-${id}`)?.scrollIntoView({ block: "center" }), 0);
  }

  async function copyQuestions() {
    try {
      await navigator.clipboard.writeText(shown.map((q, i) => `${i + 1}. ${q.text}`).join("\n"));
      toast("Questions copied");
    } catch {
      toast("Copy failed. Please select the text instead.");
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      {storageError ? <p role="alert" className="mb-4 rounded-xl border border-[var(--danger)] p-3 text-sm">{storageError}</p> : null}
      <div className="mb-4 lg:hidden">
        <Tabs tabs={[{ id: "source", label: "Message" }, { id: "analysis", label: "Analysis" }]} value={mobileTab} onChange={setMobileTab} />
      </div>
      <div className="grid gap-8 lg:grid-cols-2">
        <section aria-label="Client messages" className={`space-y-4 ${mobileTab === "source" ? "" : "hidden lg:block"}`}>
          <div className="space-y-4 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto">
            <div className="flex items-center justify-between gap-2">
              <h1 className="font-display text-2xl">Client messages</h1>
              <Badge tone="accent">{MODE[p.mode]}</Badge>
            </div>
            <p className="text-xs text-muted">The client's words are never changed. Highlights show which words each point came from.</p>
            {[...p.messages].sort((a, b) => a.order - b.order).map((m) => (
              <Card key={m.id}>
                <p className="text-xs font-medium uppercase tracking-wide text-muted">{messageLabel(m.id, p.messages)}</p>
                <div className="mt-2"><HighlightedSource message={m} requirements={p.requirements} activeId={activeId} onSelect={setActiveId} onOpen={show} /></div>
              </Card>
            ))}
            <Link to="/brief" className="inline-block text-sm text-accent underline">Log a client reply</Link>
            {active?.quote && activeMessage && active.start !== null && active.end !== null ? (
              <Card className="text-sm">
                <p className="text-xs font-medium uppercase tracking-wide text-muted">Words around “{active.quote}”</p>
                <p className="mt-2 whitespace-pre-wrap break-words text-muted">
                  {activeMessage.text.slice(Math.max(0, active.start - 80), active.start)}
                  <mark className="evidence-mark is-active text-ink">{active.quote}</mark>
                  {activeMessage.text.slice(active.end, active.end + 80)}
                </p>
                <p className="mt-2 text-xs text-muted">A real quote can still be misread. Correct the point if it is wrong.</p>
              </Card>
            ) : null}
          </div>
        </section>

        <section aria-label="Analysis" className={`space-y-4 ${mobileTab === "analysis" ? "" : "hidden lg:block"}`}>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-display text-2xl">Analysis</h2>
            <span className="text-sm text-confirmed">{count("confirmed")} confirmed</span>
            <span className="text-sm text-unclear">{count("unclear")} unclear</span>
            <span className="text-sm text-missing">{count("missing")} missing</span>
          </div>
          <div className="flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-line bg-slate-50 p-4 text-slate-900">
            <ReadinessIndicator />
            <RiskRadarDrawer />
          </div>
          <label className="block text-sm">
            Project category
            <Select className="mt-1" value={p.projectType} onChange={(e) => useBrief.getState().setProjectType(e.target.value as ProjectType)}>
              <TypeOptions />
            </Select>
          </label>

          <DeepCheck p={p} />

          {skipped.length || foreign ? (
            <Card className="border-unclear/50">
              <h3 className="font-display text-xl">Words we did not understand</h3>
              {foreign ? <p className="mt-1 text-sm">Part of this message is in a script our check cannot read, such as Hindi. Use Deep Check for it, or type it in English letters.</p> : null}
              {skipped.length ? <p className="mt-1 text-sm text-muted">These led to no point, so they are not in the brief. Add what matters.</p> : null}
              <ul className="mt-2 divide-y divide-line">
                {skipped.map((u) => (
                  <li key={`${u.messageId}:${u.start}`} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <span className="min-w-0 break-words font-mono">“{u.quote}”</span>
                    <Button variant="secondary" className="shrink-0 px-2 py-1 text-xs" aria-label={`Add as a point: ${u.quote}`} onClick={() => useBrief.getState().addFromWords(u.messageId, u.start, u.end)}>Add as a point</Button>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}

          {conflicts.length > 0 ? (
            <Card className="border-unclear/50">
              <h3 className="font-display text-xl">Contradictions</h3>
              {conflicts.map((c) => (
                <div key={c.id} className="mt-3">
                  <p className="text-sm">{c.explanation} Ask the client which one is right.</p>
                  <div className="mt-2 grid gap-3 sm:grid-cols-2">
                    {([["earlier", c.evidenceA], ["later", c.evidenceB]] as const).map(([side, e]) => (
                      <div key={side} className="rounded-xl bg-line/40 p-3 text-sm">
                        <p className="text-xs text-muted">{messageLabel(e.messageId, p.messages)}</p>
                        <p className="my-1 break-words font-mono">“{e.quote}”</p>
                        <Button variant="secondary" className="px-2 py-1 text-xs" onClick={() => useBrief.getState().resolveContradiction(c.id, side)}>Client confirmed this one</Button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </Card>
          ) : null}

          <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Status filter">
            <Filter size={16} className="text-muted" aria-hidden />
            {FILTERS.map(([id, label]) => (
              <Button key={id} variant={filter === id ? "primary" : "secondary"} aria-pressed={filter === id} className="px-3 py-1 text-xs" onClick={() => setFilter(id)}>{label}</Button>
            ))}
          </div>
          {visible.length === 0 ? <EmptyState title="Nothing here" body="Try another filter." /> : null}
          {visible.map((r) => (
            <div key={r.id} className="space-y-3">
              <RequirementCard p={p} req={r} active={activeId === r.id} onActive={setActiveId} onOpen={(id) => (id === r.id ? (setActiveId(id), setOpenId(openId === id ? null : id)) : show(id))} onShowSource={() => setMobileTab("source")} />
              {ambiguity && openId === r.id ? (
                <Card className="border-unclear/40">
                  <h3 className="font-medium">Why “{ambiguity.phrase}” is unclear</h3>
                  <p className="mt-1 text-sm text-muted">{ambiguity.reason}</p>
                  <List title="It could mean (suggestions only)" items={ambiguity.interpretations} />
                  <List title="What could go wrong" items={ambiguity.consequences} />
                  <List title="Decisions it affects" items={ambiguity.relatedDecisions} />
                  <List title="Ask the client" items={ambiguity.questions} />
                </Card>
              ) : null}
            </div>
          ))}

          <Card>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-xl">Questions for the client</h3>
              <div className="flex gap-2">
                {open.length > 5 ? <Button variant="ghost" onClick={() => setAllQuestions(!allQuestions)}>{allQuestions ? "Show top 5" : `Show all ${open.length}`}</Button> : null}
                <Button variant="secondary" disabled={!shown.length} onClick={copyQuestions}><Copy size={14} /> Copy</Button>
              </div>
            </div>
            {open.length ? <p className="mt-1 text-xs text-muted">Log only what the client really said. It is saved as a client reply.</p> : <p className="mt-2 text-sm text-muted">No open questions.</p>}
            <ul className="mt-3 space-y-3">
              {shown.map((q) => {
                const group = open.filter((x) => x.priority === q.priority);
                const linked = p.requirements.some((r) => r.id === q.requirementId);
                return <QuestionCard key={q.id} question={q} first={group[0] === q} last={group.at(-1) === q} onShow={linked ? () => show(q.requirementId) : undefined} />;
              })}
            </ul>
          </Card>
        </section>
      </div>
    </div>
  );
}

function List({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <div className="mt-3">
      <p className="text-xs font-medium text-muted">{title}</p>
      <ul className="mt-1 list-disc pl-5 text-sm">{items.map((item) => <li key={item}>{item}</li>)}</ul>
    </div>
  );
}
