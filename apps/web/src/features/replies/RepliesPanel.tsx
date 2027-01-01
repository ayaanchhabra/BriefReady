import { useState } from 'react'
import { messageLabel, useBrief, type Project } from '../../store'
import { needsAi } from '../analysis/askDeepCheck'
import { useHandover } from '../analysis/handover'
import { Button, Card, Empty, inputClass, Notice, Tag, when } from '../brief/kit'

function MessageCard({ p, id }: { p: Project; id: string }) {
  const m = p.messages.find(x => x.id === id)!
  const [draft, setDraft] = useState<string | null>(null)
  const edits = p.sourceEdits.filter(e => e.messageId === id)
  return <li className="rounded-lg border border-slate-200 p-4">
    <div className="mb-2 flex flex-wrap items-center gap-2 text-sm"><strong>{messageLabel(id, p.messages)}</strong><span className="text-slate-600">{when(m.createdAt)}</span>{p.archivedMessageIds.includes(id) && <Tag>Not used in this draft</Tag>}{edits.length > 0 && <Tag tone="amber">Source edited</Tag>}
      {draft === null && <Button kind="quiet" className="ml-auto" onClick={() => setDraft(m.text)}>Fix source text</Button>}</div>
    {draft === null ? <p className="whitespace-pre-wrap break-words">{m.text}</p> : <>
      <p className="mb-2 text-sm text-slate-600">Only fix copying mistakes. Points that lose their quoted wording will be flagged, and the old text is kept.</p>
      <textarea aria-label="Source text" className={`${inputClass} min-h-28`} value={draft} onChange={e => setDraft(e.target.value)} />
      <div className="mt-2 flex gap-2"><Button kind="primary" disabled={!draft.trim() || draft === m.text} onClick={() => { useBrief.getState().editMessageSource(id, draft); setDraft(null) }}>Save</Button><Button onClick={() => setDraft(null)}>Cancel</Button></div></>}
    {edits.length > 0 && <details className="mt-2 text-sm"><summary className="cursor-pointer text-slate-600">Earlier wording</summary>{edits.map(e => <p key={e.at} className="mt-1 whitespace-pre-wrap text-slate-600">{when(e.at)}: {e.previousText}</p>)}</details>}
  </li>
}
export function Contradictions({ p }: { p: Project }) {
  const open = p.contradictions.filter(c => c.state === 'open')
  if (!open.length) return null
  return <Card title={`Contradictions (${open.length})`} className="border-amber-300">
    <ul className="space-y-4">{open.map(c => <li key={c.id}><p className="mb-2 text-sm text-slate-700">{c.explanation} Check with the client before you choose.</p>
      <div className="grid gap-3 sm:grid-cols-2">{([['earlier', c.evidenceA], ['later', c.evidenceB]] as const).map(([side, e], i) => <div key={side} className="flex flex-col items-start gap-2 rounded-lg bg-slate-50 p-3"><span className="text-sm text-slate-600">{messageLabel(e.messageId, p.messages)}</span><q className="flex-1 font-medium">{e.quote}</q><Button onClick={() => useBrief.getState().resolveContradiction(c.id, side)}>Client confirmed this one<span className="sr-only"> ({i ? 'second' : 'first'})</span></Button></div>)}</div></li>)}</ul>
  </Card>
}
export function RepliesPanel({ p }: { p: Project }) {
  const [text, setText] = useState(''), [error, setError] = useState(''), [result, setResult] = useState<string | null>(null)
  const submit = () => {
    try {
      const before = p.history.length
      useBrief.getState().addReply(text)
      const notes = useBrief.getState().project!.history.slice(before).filter(h => h.type !== 'reply')
      // The visitor chose "always", so a new unclear reply goes to the AI as well.
      const now = useBrief.getState().project!, sent = useHandover.getState().always && needsAi(now)
      if (sent) void useHandover.getState().send(now)
      setResult(notes.length ? notes.map(n => n.text).join('\n') : `Reply logged. It did not settle any open point.${sent ? ' It was also sent to the AI, as you chose.' : ''}`); setText(''); setError('')
    } catch { setError('The reply could not be analysed, so nothing was changed. Your text is still here. Please try again.') }
  }
  const messages = [...p.messages].sort((a, b) => a.order - b.order)
  return <div className="space-y-4">
    <Card title="Log a client reply">
      <textarea aria-label="Client reply" className={`${inputClass} min-h-28`} placeholder="Paste exactly what the client wrote" value={text} onChange={e => setText(e.target.value)} />
      <div className="mt-3"><Button kind="primary" disabled={!text.trim()} onClick={submit}>Log reply</Button></div>
      <div className="mt-3 empty:hidden" aria-live="polite">{error && <Notice tone="red">{error}</Notice>}{!error && result && <div className="whitespace-pre-line rounded-lg bg-slate-100 px-4 py-3 text-sm">{result}</div>}</div>
    </Card>
    <Contradictions p={p} />
    <Card title="Conversation"><ol className="space-y-3">{messages.map(m => <MessageCard key={m.id} p={p} id={m.id} />)}</ol></Card>
    <Card title="Decision history">{p.history.length ? <ol className="space-y-3">{[...p.history].reverse().map(h => <li key={h.id} className="grid gap-x-4 text-sm sm:grid-cols-[9rem_1fr]"><time className="text-slate-600">{when(h.at)}</time><span className="break-words">{h.text}</span></li>)}</ol> : <Empty title="No decisions yet" />}</Card>
  </div>
}
