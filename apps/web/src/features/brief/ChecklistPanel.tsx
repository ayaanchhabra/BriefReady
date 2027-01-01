import { Trash2 } from 'lucide-react'
import { useBrief, type Project } from '../../store'
import { groupsOf } from './exportText'
import { AddLine, Button, Card, EditableText, Tag } from './kit'

const HELP = { freelancer: 'Work you have agreed to do.', client: 'Things the client has said they will provide.', clarification: 'These clear by themselves when the client’s reply settles them.', acceptance: 'How both sides will know the work is finished. Suggestions count only after you approve them.' }
export function ChecklistPanel({ p }: { p: Project }) {
  const { toggleChecklist, editChecklist, approveChecklist, addChecklist, removeChecklist } = useBrief.getState()
  return <div className="space-y-4">{groupsOf(p).map(([g, title]) => {
    const items = p.checklist.filter(i => i.group === g)
    return <Card key={g} title={title}>
      <p className="-mt-2 mb-3 text-sm text-slate-600">{HELP[g]}</p>
      <ul className="divide-y divide-slate-100">{items.map(i => <li key={i.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
        <input type="checkbox" className="size-5 shrink-0 accent-slate-900" aria-label={`Done: ${i.text}`} checked={i.done} disabled={i.proposed} onChange={() => toggleChecklist(i.id)} />
        <div className={`min-w-0 flex-1 basis-48 ${i.done ? 'text-slate-500 line-through' : ''}`}><EditableText label={i.text} value={i.text} onSave={t => editChecklist(i.id, t)} /></div>
        {i.requirementId && p.staleIds.includes(i.requirementId) && <Tag tone="amber">Source changed</Tag>}
        {i.proposed && <><Tag tone="amber">Proposed</Tag><Button onClick={() => approveChecklist(i.id)}>Approve</Button></>}
        {i.id.startsWith('own:') && <><Tag>Added by you</Tag><Button kind="quiet" aria-label={`Remove ${i.text}`} onClick={() => removeChecklist(i.id)}><Trash2 size={14} /></Button></>}
      </li>)}</ul>
      {!items.length && <p className="text-sm text-slate-600">Nothing here yet.</p>}
      {g !== 'clarification' && <AddLine label={`Add to ${title}`} placeholder="Add an item" onAdd={t => addChecklist(g, t)} />}
    </Card>
  })}</div>
}
