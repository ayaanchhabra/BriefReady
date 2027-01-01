import { Link } from '@/components/ui/Link'
import { useState } from 'react'
import type { ScopeChange } from '@briefready/shared'
import { messageLabel, readiness, useBrief, type AcceptedChange, type Project } from '../../store'
import { possibleWork } from '../../store/logic/scope'
import { MessagesPanel } from '../brief/MessagesPanel'
import { Button, Card, Empty, inputClass, Notice, StatusBadge, Tag } from '../brief/kit'
import { VersionHistory } from './VersionHistory'

const TYPE: Record<ScopeChange['type'], [string, 'slate' | 'red' | 'amber' | 'green']> = { included: ['Already included', 'green'], new: ['New request', 'amber'], modified: ['Changed', 'amber'], removed: ['Removed', 'red'], reversed_exclusion: ['Was excluded', 'red'], needs_clarification: ['Needs clarification', 'amber'] }
const STATE: Record<ScopeChange['state'], string> = { pending: 'Not decided', accepted: 'In the draft', rejected: 'Rejected', discuss: 'To discuss', deferred: 'Deferred' }

function Change({ c, p }: { c: AcceptedChange; p: Project }) {
  const set = (s: ScopeChange['state']) => useBrief.getState().setScopeChange(c.id, s)
  const original = p.agreed?.requirements.find(r => r.id === c.originalRequirementId), work = c.type === 'included' || c.type === 'removed' ? [] : possibleWork(c.requirement)
  const affected = c.affectedIds.map(id => p.agreed?.requirements.find(r => r.id === id && r.category !== 'exclusion')?.title).filter(Boolean), tests = p.checklist.filter(i => i.group === 'acceptance' && c.affectedIds.includes(i.requirementId)).map(i => i.text)
  const ask = c.type === 'needs_clarification' ? c.requirement.clarificationQuestion ?? 'Could you say exactly what you would like?' : c.type === 'included' ? null : 'How should this change affect the price and the delivery date?'
  const asked = p.questions.some(q => q.state === 'open' && q.text === ask)
  return <li className="rounded-xl border border-slate-200 bg-white p-5">
    <div className="mb-3 flex flex-wrap items-center gap-2"><h3 className="font-semibold">{c.requirement.title}</h3><Tag tone={TYPE[c.type][1]}>{TYPE[c.type][0]}</Tag><span className="ml-auto text-sm text-slate-600">{STATE[c.state]}</span></div>
    <p className="mb-3">{c.reason}</p>
    <div className="grid gap-3 sm:grid-cols-2"><div className="rounded-lg bg-slate-50 p-3"><p className="text-sm text-slate-600">Agreed scope</p>{original ? <><p className="font-medium">{original.title}</p>{original.quote ? <p className="text-sm">{messageLabel(original.messageId, p.messages)}: “{original.quote}”</p> : <p className="text-sm">{original.status === 'missing' ? 'To be confirmed' : original.description}</p>}</> : <p>Not mentioned</p>}</div>
      <div className="rounded-lg bg-slate-50 p-3"><p className="text-sm text-slate-600">New request</p><p className="font-medium">“{c.newEvidence.quote}”</p><p className="text-sm">{messageLabel(c.newEvidence.messageId, p.messages)}</p></div></div>
    <dl className="mt-3 space-y-1 text-sm">{work.length > 0 && <div><dt className="inline font-medium">Possible extra work: </dt><dd className="inline">{work.join(', ')}</dd></div>}{affected.length > 0 && <div><dt className="inline font-medium">Affects: </dt><dd className="inline">{affected.join(', ')}</dd></div>}{tests.length > 0 && <div><dt className="inline font-medium">Acceptance tests to review: </dt><dd className="inline">{tests.join(', ')}</dd></div>}</dl>
    {ask && c.state !== 'accepted' && c.state !== 'rejected' && <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm"><span className="flex-1 basis-52"><span className="font-medium">Ask the client: </span>{ask}</span><Button kind="quiet" disabled={asked} onClick={() => useBrief.getState().addQuestion(ask)}>{asked ? 'In your questions' : 'Add to questions'}</Button></div>}
    {c.type !== 'included' && c.state !== 'accepted' && <div className="mt-4 flex flex-wrap gap-2"><Button kind="primary" onClick={() => set('accepted')}>Accept into draft</Button>{([['discuss', 'Discuss'], ['deferred', 'Defer'], ['rejected', 'Reject']] as const).map(([s, label]) => <Button key={s} aria-pressed={c.state === s} disabled={c.state === s} onClick={() => set(s)}>{label}</Button>)}</div>}
  </li>
}
export function ScopePage() {
  const p = useBrief(s => s.project)
  const [text, setText] = useState(''), [error, setError] = useState(''), [calm, setCalm] = useState(false)
  if (!p) return <Empty title="No project yet">Paste a client request on the <Link className="underline" to="/start">Start page</Link> first.</Empty>
  const r = readiness(p), draftDiffers = !!p.agreed && JSON.stringify(p.agreed.requirements.map(x => [x.id, x.status, x.quote, x.description])) !== JSON.stringify(p.requirements.map(x => [x.id, x.status, x.quote, x.description]))
  const check = () => { try { const before = p.scopeChanges.length; useBrief.getState().checkScopeChange(text); setCalm(useBrief.getState().project!.scopeChanges.length === before); setText(''); setError('') } catch { setError('This message could not be checked, so nothing was changed. Please try again.') } }
  const agreed = p.agreed?.requirements.filter(x => x.status === 'confirmed') ?? []
  return <div className="mx-auto max-w-4xl space-y-6">
    <div><h1 className="font-display text-3xl">Scope changes</h1><p className="text-slate-600">Compare new requests with what you both agreed.</p></div>
    {!p.agreed ? <Card title="Agree the scope first"><p className="mb-3">Once the client is happy with the brief, save it as the agreed scope. New requests will be compared with it.</p>{r.blockers.length > 0 && <div className="mb-3"><Notice>{r.blockers.length} important {r.blockers.length > 1 ? 'points are' : 'point is'} still open: {r.blockers.map(b => b.title).join(', ')}. You can still continue.</Notice></div>}<Button kind="primary" onClick={() => useBrief.getState().agreeScope()}>The client agreed to this scope</Button></Card>
      : <>
        {draftDiffers && <Notice><div className="flex flex-wrap items-center justify-between gap-3"><span className="flex-1 basis-60">Your draft is different from the agreed scope. It only becomes the agreed scope when the client approves it.</span><Button onClick={() => useBrief.getState().agreeScope()}>The client approved the update</Button></div></Notice>}
        <Card title="Check a new request"><textarea aria-label="New client request" className={`${inputClass} min-h-24`} placeholder="Paste the client’s new message" value={text} onChange={e => setText(e.target.value)} /><div className="mt-3"><Button kind="primary" disabled={!text.trim()} onClick={check}>Compare with agreed scope</Button></div>{error && <div className="mt-3"><Notice tone="red">{error}</Notice></div>}{calm && !error && <div className="mt-3"><Notice>This message asks for no change. It was saved in the conversation.</Notice></div>}</Card>
        {p.scopeChanges.length ? <ul className="space-y-4" aria-label="Changes">{[...p.scopeChanges].reverse().map(c => <Change key={c.id} c={c} p={p} />)}</ul> : <Empty title="No new requests yet">Things the client doesn’t mention are never treated as removed.</Empty>}
        <Card title={`Agreed scope (version ${p.agreed.version})`}><ul className="space-y-2">{agreed.map(x => <li key={x.id} className="flex flex-wrap items-center justify-between gap-2"><span>{x.title}</span><StatusBadge status="confirmed" label="Agreed" /></li>)}{!agreed.length && <li className="text-slate-600">Nothing was confirmed when this was agreed.</li>}</ul></Card>
        {p.scopeChanges.length > 0 && <MessagesPanel p={p} start="scope" only={['scope', 'extra', 'approval']} />}
      </>}
    <VersionHistory p={p} />
  </div>
}
