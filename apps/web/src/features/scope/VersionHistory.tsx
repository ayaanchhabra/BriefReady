import { useState } from 'react'
import { useBrief, type Project } from '../../store'
import { compareVersions } from '../../store/logic/versions'
import { TBC } from '../brief/buildBrief'
import { AddLine, Button, Card, inputClass, StatusBadge, Tag, when } from '../brief/kit'

export function VersionHistory({ p }: { p: Project }) {
  const last = p.versions.at(-1)!.number
  const [fromPick, setFrom] = useState(p.versions[0].number), [toPick, setTo] = useState<number | null>(null), [confirm, setConfirm] = useState<number | null>(null)
  // Old automatic versions are removed when there are many, so a chosen one may be gone.
  const has = (n: number | null) => p.versions.some(v => v.number === n)
  const from = has(fromPick) ? fromPick : p.versions[0].number, to = has(toPick) ? toPick! : last, get = (n: number) => p.versions.find(v => v.number === n)!
  const d = compareVersions(get(from).snapshot, get(to).snapshot), nothing = !d.added.length && !d.removed.length && !d.modified.length && !d.manual.length
  const select = (label: string, value: number, set: (n: number) => void) => <label className="flex-1 basis-48 text-sm font-medium">{label}<select className={`${inputClass} mt-1 min-h-10`} value={value} onChange={e => set(+e.target.value)}>{p.versions.map(v => <option key={v.number} value={v.number}>{v.number}. {v.label}</option>)}</select></label>
  const show = (r: { status: 'confirmed' | 'unclear' | 'missing'; description: string; quote: string | null }) => <><StatusBadge status={r.status} /> <span>{r.status === 'missing' ? TBC : r.description || r.quote || 'Needs checking'}</span></>
  return <Card title="Version history">
    <ol className="divide-y divide-slate-100">{[...p.versions].reverse().map(v => <li key={v.number} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm"><strong>Version {v.number}</strong><span className="min-w-0 flex-1 basis-40">{v.label}</span>{p.agreed?.version === v.number && <Tag tone="green">Agreed</Tag>}<span className="text-slate-600">{when(v.createdAt)}</span>
      {v.number !== last && (confirm === v.number ? <span className="flex gap-1"><Button onClick={() => { useBrief.getState().restoreVersion(v.number); setConfirm(null); setTo(null) }}>Restore as draft</Button><Button kind="quiet" onClick={() => setConfirm(null)}>Cancel</Button></span> : <Button kind="quiet" onClick={() => setConfirm(v.number)}>Restore</Button>)}</li>)}</ol>
    {p.versions.length > 15 && <p className="mt-2 text-sm text-slate-600">To save space, older automatic versions are removed first. The first and the agreed version always stay.</p>}
    <AddLine label="Version name" placeholder="Name this version to save it" onAdd={t => useBrief.getState().saveVersion(t)} />
    {p.versions.length > 1 && <div className="mt-6"><h3 className="mb-2 font-medium">Compare versions</h3><div className="flex flex-wrap gap-3">{select('From', from, setFrom)}{select('To', to, setTo)}</div>
      <div className="mt-4 space-y-4 text-sm">{nothing && <p className="text-slate-600">These versions have the same content.</p>}
        {d.modified.map(m => <div key={m.after.id}><p className="mb-1 font-medium">{m.after.title}</p><div className="grid gap-2 sm:grid-cols-2"><div className="rounded-lg bg-slate-50 p-3">{show(m.before)}</div><div className="rounded-lg bg-slate-50 p-3">{show(m.after)}</div></div></div>)}
        {d.added.map(r => <p key={r.id}><Tag tone="green">Added</Tag> {r.title}</p>)}{d.removed.map(r => <p key={r.id}><Tag tone="red">Removed</Tag> {r.title}</p>)}{d.manual.map(t => <p key={t}><Tag>Added by you</Tag> {t}</p>)}</div></div>}
  </Card>
}
