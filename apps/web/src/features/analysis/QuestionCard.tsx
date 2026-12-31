import type { Question } from "@briefready/shared";
import { useState } from "react";
import { Badge, Button, Input, Select } from "@/components/ui";
import { useBrief } from "@/store";

const OTHER = "Something else";
const UNSURE = "Unsure";
const PRIORITY = {
  dealbreaker: ["Dealbreaker", "missing"],
  important: ["Important", "unclear"],
  later: ["Can decide later", "neutral"],
} as const;

export function PriorityChip({ priority }: { priority: Question["priority"] }) {
  const [label, tone] = PRIORITY[priority];
  return <Badge tone={tone}>{label}</Badge>;
}

/** One question: edit its wording, move it, or record what the client answered. */
export function QuestionCard({ question: q, first, last, onShow }: { question: Question; first: boolean; last: boolean; onShow?: () => void }) {
  const { editQuestion, moveQuestion, removeQuestion, answerQuestion, importClientAnswers } = useBrief.getState();
  const [text, setText] = useState(q.text);
  const [picked, setPicked] = useState("");
  const [typed, setTyped] = useState("");

  const options = q.type === "yes_no" ? ["Yes", "No"] : q.options ?? [];
  const isChoice = options.length > 0;
  const answer = picked === UNSURE ? UNSURE : isChoice && picked !== OTHER ? picked : typed.trim();
  const inputType = q.type === "date" || q.type === "number" ? q.type : "text";

  return (
    <li className="rounded-xl border border-line p-3">
      <div className="flex flex-wrap items-center gap-2">
        <PriorityChip priority={q.priority} />
        {onShow ? <button type="button" className="text-xs text-accent underline" onClick={onShow}>View related requirement</button> : null}
      </div>
      <textarea
        aria-label="Edit clarification question"
        className="mt-2 w-full rounded-lg border border-line bg-transparent p-2 text-sm"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => (text.trim() ? editQuestion(q.id, text) : setText(q.text))}
      />
      <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
        {isChoice ? (
          <Select aria-label={`Client's answer: ${q.text}`} className="max-w-xs" value={picked} onChange={(e) => setPicked(e.target.value)}>
            <option value="">What did the client answer?</option>
            {[...options, OTHER, UNSURE].map((o) => <option key={o}>{o}</option>)}
          </Select>
        ) : null}
        {!isChoice || picked === OTHER ? (
          <Input
            aria-label={`Client's answer in words: ${q.text}`}
            className="max-w-xs"
            type={inputType}
            placeholder="What did the client answer?"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
          />
        ) : null}
        <Button variant="secondary" disabled={!answer || answer === UNSURE} onClick={() => importClientAnswers([{ questionId: q.id, answer }])}>
          Log client's answer
        </Button>
      </div>
      {answer === UNSURE ? <p className="mt-2 text-xs text-muted">The client is unsure, so this stays open.</p> : null}
      <div className="mt-2 flex flex-wrap gap-1">
        <Button variant="ghost" className="px-2 py-1 text-xs" disabled={first} onClick={() => moveQuestion(q.id, -1)}>Up</Button>
        <Button variant="ghost" className="px-2 py-1 text-xs" disabled={last} onClick={() => moveQuestion(q.id, 1)}>Down</Button>
        <Button variant="ghost" className="px-2 py-1 text-xs" title="Hides the question. The requirement stays open." onClick={() => answerQuestion(q.id, "")}>Mark answered</Button>
        <Button variant="ghost" className="px-2 py-1 text-xs" onClick={() => removeQuestion(q.id)}>Remove</Button>
      </div>
    </li>
  );
}
