import { useState } from 'react'
import { ArrowDown, ArrowUp, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { useUndo } from '@/lib/useUndo'
import { openQuestions, useBrief, type Project } from '../../store'
import { buildBrief, TBC, type BriefSection } from './buildBrief'
import { AddLine, Button, Card, EditableText, StatusBadge } from './kit'

function Section({ s }: { s: BriefSection }) {
  const { editBriefText, resetBriefText, addManualItem, removeManualItem } = useBrief.getState()
  const [adding, setAdding] = useState(false)
  if (s.key === 'title') return <Card title={s.title}><EditableText className="text-lg font-semibold" label="project title" value={s.items[0]?.text ?? ''} placeholder={TBC} canClear onSave={t => (t ? editBriefText('title', t) : resetBriefText('title'))} /></Card>
  return <Card title={s.title} action={s.canAdd && !adding && <Button kind="quiet" onClick={() => setAdding(true)}><Plus size={16} />Add</Button>}>
    {!s.items.length && <p className="text-sm text-slate-600">{s.key === 'pending' ? 'Nothing is waiting.' : s.key === 'exclusions' ? 'Nothing has been excluded.' : TBC}</p>}
    <ul className="divide-y divide-slate-100">
      {s.items.map(i => <li key={i.key} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 py-2.5 first:pt-0 last:pb-0">
        <div className="min-w-0 flex-1 basis-60">
          {s.key === 'pending' || s.key === 'acceptance' ? <span>{i.text}</span> : i.manualId ? <span>{i.text}</span> : <EditableText label={i.text} value={i.text} onSave={t => editBriefText(i.key, t)} />}
          {i.source && <p className="mt-0.5 text-sm text-slate-600">{i.source}{i.quote && <>: “{i.quote}”</>}</p>}
        </div>
        <div className="flex items-center gap-1">
          {i.edited ? <StatusBadge status="manual" /> : i.status !== 'manual' && <StatusBadge status={i.status} />}
          {i.edited && !i.manualId && <Button kind="quiet" aria-label={`Undo your edit to ${i.text}`} title="Undo your edit" onClick={() => resetBriefText(i.key)}><RotateCcw size={14} /></Button>}
          {i.manualId && <Button kind="quiet" aria-label={`Remove ${i.text}`} onClick={() => removeManualItem(i.manualId!)}><Trash2 size={14} /></Button>}
        </div>
      </li>)}
    </ul>
    {adding && <AddLine label={`Add to ${s.title}`} placeholder="This will be labelled “Added by you”" onAdd={t => { addManualItem(s.key, t); setAdding(false) }} />}
  </Card>
}
function Questions({ p }: { p: Project }) {
  const { editQuestion, moveQuestion, removeQuestion, answerQuestion, addQuestion } = useBrief.getState()
  const undoable = useUndo()
  const [all, setAll] = useState(false)
  const open = openQuestions(p), shown = all ? open : open.slice(0, 5)
  const NAME = { dealbreaker: 'Before you start', important: 'Before building', later: 'Can wait' }
  return <Card title="Questions for the client" action={open.length > 5 && <Button kind="quiet" onClick={() => setAll(!all)}>{all ? 'Show top 5' : `Show all ${open.length}`}</Button>}>
    {!open.length && <p className="text-sm text-slate-600">No open questions.</p>}
    <ol className="divide-y divide-slate-100">{shown.map(q => {
      const group = open.filter(x => x.priority === q.priority), at = group.indexOf(q)
      return <li key={q.id} className="flex flex-wrap items-start justify-between gap-2 py-2.5 first:pt-0">
        <div className="min-w-0 flex-1 basis-60"><EditableText label={q.text} value={q.text} onSave={t => editQuestion(q.id, t)} /><p className="text-sm text-slate-600">{NAME[q.priority]}</p></div>
        <div className="flex">
          <Button kind="quiet" aria-label={`Move up: ${q.text}`} disabled={at === 0} onClick={() => moveQuestion(q.id, -1)}><ArrowUp size={14} /></Button>
          <Button kind="quiet" aria-label={`Move down: ${q.text}`} disabled={at === group.length - 1} onClick={() => moveQuestion(q.id, 1)}><ArrowDown size={14} /></Button>
          <Button kind="quiet" title="Hides the question. The requirement stays open until the client’s reply is logged." onClick={() => undoable('Question marked as answered', () => answerQuestion(q.id, ''))}>Mark answered</Button>
          <Button kind="quiet" aria-label={`Remove: ${q.text}`} onClick={() => undoable('Question removed', () => removeQuestion(q.id))}><Trash2 size={14} /></Button>
        </div></li>
    })}</ol>
    <AddLine label="Add a question" placeholder="Add your own question" onAdd={t => addQuestion(t)} />
  </Card>
}
export function BriefEditor({ p }: { p: Project }) {
  const { sections } = buildBrief(p)
  return <div className="space-y-4">{sections.filter(s => s.key !== 'questions').map(s => <Section key={s.key} s={s} />)}<Questions p={p} /></div>
}
