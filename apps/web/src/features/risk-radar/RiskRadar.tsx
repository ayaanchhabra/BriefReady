import { useState } from 'react'
import { ShieldAlert } from 'lucide-react'
import { useBrief } from '../../store'
import { findRisks } from '../../store/logic/risks'
import { Button, Drawer, Empty, Tag } from '../brief/kit'

const LEVEL = { dealbreaker: ['High', 'red'], important: ['Medium', 'amber'], later: ['Low', 'slate'] } as const
const TYPE = { scope: 'Scope', deadline: 'Deadline', workload: 'Workload', profitability: 'Profit' }
/** For the freelancer only. Do not render this on /checkin or any page a client can open. */
export function RiskRadarDrawer() {
  const p = useBrief(s => s.project), [open, setOpen] = useState(false)
  if (!p) return null
  const risks = findRisks(p), asked = (t: string | null) => p.questions.some(q => q.state === 'open' && q.text === t)
  return <>
    <Button onClick={() => setOpen(true)}><ShieldAlert size={16} />Private risks ({risks.length})</Button>
    <Drawer open={open} onClose={() => setOpen(false)} title="Private risks">
      <p className="mb-4 text-sm text-slate-600">Only you can see this. It is left out of the brief, copies, exports, messages and client links. These are possibilities, not predictions.</p>
      {!risks.length && <Empty title="No open risks">Every point is confirmed and its details are decided.</Empty>}
      <ul className="space-y-5">{risks.map(r => <li key={r.id} className="border-t border-slate-200 pt-4">
        <div className="mb-1 flex flex-wrap items-center gap-2"><h3 className="font-semibold">{r.title}</h3><Tag tone={LEVEL[r.priority][1]}>{LEVEL[r.priority][0]}</Tag><Tag>{TYPE[r.type]}</Tag></div>
        <p>{r.why}</p>{r.quote && <p className="mt-1 text-sm text-slate-600">{r.source}: “{r.quote}”</p>}
        {r.interpretations.length > 0 && <><h4 className="mt-3 text-sm font-medium">It could mean</h4><ul className="list-disc pl-5 text-sm">{r.interpretations.map(x => <li key={x}>{x}</li>)}</ul></>}
        {r.extraWork.length > 0 && <p className="mt-3 text-sm"><span className="font-medium">Possible extra work: </span>{r.extraWork.join(', ')}</p>}
        {r.question && <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 p-3 text-sm"><span className="min-w-0 flex-1 basis-52">{r.question}</span><Button disabled={asked(r.question)} onClick={() => useBrief.getState().addQuestion(r.question!, { requirementId: r.requirementId, priority: r.priority })}>{asked(r.question) ? 'In your questions' : 'Add to questions'}</Button></div>}
      </li>)}</ul>
    </Drawer>
  </>
}
