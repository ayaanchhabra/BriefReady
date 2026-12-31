import { useState } from 'react'
import type { Project } from '../../store'
import { draftMessage, PURPOSES, TONES, type Purpose, type Tone } from './messages'
import { Button, Card, CopyButton, inputClass } from './kit'

export function MessagesPanel({ p, start = 'clarify', only }: { p: Project; start?: Purpose; only?: Purpose[] }) {
  const [purpose, setPurpose] = useState<Purpose>(start), [tone, setTone] = useState<Tone>('whatsapp')
  const fresh = draftMessage(p, purpose, tone), key = `${purpose}:${tone}`
  const [edits, setEdits] = useState<Record<string, string>>({})
  const text = edits[key] ?? fresh
  const reset = () => setEdits(({ [key]: _drop, ...rest }) => rest)
  return <Card title="Write to the client">
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="text-sm font-medium">Purpose<select className={`${inputClass} mt-1 min-h-10`} value={purpose} onChange={e => setPurpose(e.target.value as Purpose)}>{(only ?? Object.keys(PURPOSES) as Purpose[]).map(k => <option key={k} value={k}>{PURPOSES[k]}</option>)}</select></label>
      <label className="text-sm font-medium">Style<select className={`${inputClass} mt-1 min-h-10`} value={tone} onChange={e => setTone(e.target.value as Tone)}>{Object.entries(TONES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
    </div>
    <textarea aria-label="Message" className={`${inputClass} mt-3 min-h-64 leading-relaxed`} value={text} onChange={e => setEdits({ ...edits, [key]: e.target.value })} />
    <div className="mt-3 flex flex-wrap items-center gap-2"><CopyButton kind="primary" text={() => text}>Copy message</CopyButton>{edits[key] !== undefined && <Button onClick={reset}>Undo my edits</Button>}<span className="text-sm text-slate-600">BriefReady never sends messages for you.</span></div>
  </Card>
}
