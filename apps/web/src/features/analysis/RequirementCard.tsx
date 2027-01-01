import { TO_BE_CONFIRMED, type Priority, type Requirement, type Status } from "@briefready/shared";
import { useState } from "react";
import { Badge, Button, Input, Select, StatusBadge, useToast } from "@/components/ui";
import { useUndo } from "@/lib/useUndo";
import { messageLabel, needsValue, useBrief, type Project } from "@/store";
import { PriorityChip } from "./QuestionCard";

const FOUND_BY = { rules: "Found by our rules", classifier: "Suggested by our classifier", llm: "Suggested by Deep Check", user: "Changed by you" };
const CATEGORIES: [string, string][] = [
  ["objective", "Objective"], ["deliverable", "Deliverable"], ["feature", "Feature"], ["page", "Page or screen"], ["location", "Place"], ["timeline", "Project length"], ["phases", "Phases"], ["content", "Content"],
  ["design", "Design"], ["constraint", "Constraint"], ["deadline", "Deadline"], ["budget", "Budget"], ["client_responsibility", "Client's job"],
  ["freelancer_responsibility", "Our job"], ["acceptance", "Acceptance check"], ["exclusion", "Not included"],
];

export function RequirementCard({ p, req, active, onActive, onOpen, onShowSource }: {
  p: Project; req: Requirement; active: boolean; onActive: (id: string) => void; onOpen: (id: string) => void; onShowSource: () => void;
}) {
  const toast = useToast(), undoable = useUndo();
  const { correctRequirement, undoCorrection, removeRequirement } = useBrief.getState();
  const [draft, setDraft] = useState<{ title: string; category: string; priority: Priority } | null>(null);
  const related = p.requirements.filter((r) => req.relatedIds.includes(r.id));
  const known = CATEGORIES.some(([id]) => id === req.category);

  function setStatus(status: Status) {
    if (status === "confirmed" && !req.quote && p.overrides[req.id]?.basis !== "approved") {
      toast("There is no client quote yet. Log the client's answer below instead.");
      return;
    }
    if (status === "confirmed" && needsValue(req)) {
      toast(`“${req.quote}” is not ${req.category === "budget" ? "an amount" : "a date"} yet. Log the client's answer below instead.`);
      return;
    }
    correctRequirement(req.id, { status });
  }

  return (
    <article
      id={`req-${req.id}`}
      onMouseEnter={() => onActive(req.id)}
      className={`w-full scroll-mt-20 rounded-2xl border p-4 text-left ${active ? "border-accent" : "border-line"} bg-[var(--card)]`}
    >
      <button type="button" className="w-full text-left" onClick={() => onOpen(req.id)} aria-pressed={active}>
        <span className="flex flex-wrap items-center gap-2">
          <StatusBadge status={req.status} />
          {req.needsReview ? <Badge tone="unclear">Needs review</Badge> : null}
          <PriorityChip priority={req.priority} />
          <span className="text-xs text-muted">{FOUND_BY[req.detectedBy]}{req.confidence !== undefined ? ` (${Math.round(req.confidence * 100)}% sure)` : ""}</span>
        </span>
        <span className="mt-2 block font-medium">{req.title}</span>
        {req.quote
          ? <span className="mt-1 block font-mono text-xs">{messageLabel(req.messageId, p.messages)}: “{req.quote}”{req.also?.length ? ` (said ${req.also.length + 1} times)` : ""}</span>
          : <span className="mt-1 block text-sm text-muted">{req.status === "confirmed" ? req.description : TO_BE_CONFIRMED}</span>}
      </button>
      {related.length > 0 ? (
        <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted">
          Said together with:
          {related.map((r) => <a key={r.id} href={`#req-${r.id}`} className="text-accent underline" onClick={(e) => { e.preventDefault(); onOpen(r.id); }}>{r.title}</a>)}
        </p>
      ) : null}
      {draft ? (
        <form
          className="mt-3 grid gap-2 sm:grid-cols-3"
          onSubmit={(e) => { e.preventDefault(); if (draft.title.trim()) { correctRequirement(req.id, { ...draft, title: draft.title.trim() }); setDraft(null); } }}
        >
          <Input aria-label="Title" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
          <Select aria-label="Type" value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })}>
            {known ? null : <option value={req.category}>{req.category.replaceAll("_", " ")}</option>}
            {CATEGORIES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </Select>
          <Select aria-label="Priority" value={draft.priority} onChange={(e) => setDraft({ ...draft, priority: e.target.value as Priority })}>
            <option value="dealbreaker">Dealbreaker</option><option value="important">Important</option><option value="later">Can decide later</option>
          </Select>
          <div className="flex gap-2 sm:col-span-3">
            <Button type="submit" className="px-3 py-1 text-xs">Save</Button>
            <Button type="button" variant="secondary" className="px-3 py-1 text-xs" onClick={() => setDraft(null)}>Cancel</Button>
          </div>
        </form>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          {(["confirmed", "unclear", "missing"] as const).filter((s) => s !== req.status || req.needsReview).map((s) => (
            <Button key={s} variant="secondary" className="px-2 py-1 text-xs" onClick={() => setStatus(s)}>Mark {s}</Button>
          ))}
          <Button variant="ghost" className="px-2 py-1 text-xs" onClick={() => setDraft({ title: req.title, category: req.category, priority: req.priority })}>Edit</Button>
          <Button variant="ghost" className="px-2 py-1 text-xs" onClick={() => undoable(`“${req.title}” removed`, () => removeRequirement(req.id))}>Remove</Button>
          {p.corrections[req.id] ? <Button variant="ghost" className="px-2 py-1 text-xs" onClick={() => undoCorrection(req.id)}>Undo my change</Button> : null}
          {req.quote ? <Button variant="ghost" className="px-2 py-1 text-xs lg:hidden" onClick={() => { onActive(req.id); onShowSource(); }}>Show in message</Button> : null}
        </div>
      )}
    </article>
  );
}
