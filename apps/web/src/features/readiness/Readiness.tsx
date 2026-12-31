import { AlertTriangle } from 'lucide-react'
import { readiness, useBrief, WEIGHT } from '../../store'
import { Card } from '../brief/kit'

function Bar({ score }: { score: number }) {
  return <div role="progressbar" aria-label="Readiness" aria-valuenow={score} aria-valuemin={0} aria-valuemax={100} className="h-2.5 overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full bg-slate-900 transition-[width] duration-700 motion-reduce:transition-none" style={{ width: `${score}%` }} /></div>
}
/** Small version for Person B's analysis screen. */
export function ReadinessIndicator() {
  const p = useBrief(s => s.project); if (!p) return null
  const r = readiness(p)
  return <div className="min-w-44"><div className="mb-1 flex justify-between text-sm"><span>Readiness</span><strong className="tabular-nums">{r.score}%</strong></div><Bar score={r.score} />{r.blockers.length > 0 && <p className="mt-1 text-sm text-red-700">{r.blockers.length} must be settled first</p>}</div>
}
export function ReadinessDashboard() {
  const p = useBrief(s => s.project); if (!p) return null
  const r = readiness(p)
  const rows: [string, number | string][] = [['All points', r.total], ['Confirmed', r.confirmed], ['Unclear', r.unclear], ['Missing', r.missing], ['Contradictions', r.contradictions], ['Matching expectations', r.matching], ['Conflicting expectations', r.conflicting], ['Checklist done', `${r.tasksDone} of ${r.tasks}`], ['Changes to decide', r.pendingChanges]]
  return <Card title="Readiness">
    <p className="mb-2 text-4xl font-semibold tabular-nums">{r.score}%</p><Bar score={r.score} />
    {r.warnings.length > 0 && <div className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800"><p className="mb-1 flex items-center gap-1.5 font-medium"><AlertTriangle size={14} aria-hidden />Not ready to start</p><ul className="space-y-1">{r.warnings.map(w => <li key={w}>{w}</li>)}</ul></div>}
    <dl className="mt-4 divide-y divide-slate-100 text-sm">{rows.map(([k, v]) => <div key={k} className="flex justify-between py-1.5"><dt className="text-slate-600">{k}</dt><dd className="font-medium tabular-nums">{v}</dd></div>)}</dl>
    <details className="mt-3 text-sm text-slate-600"><summary className="cursor-pointer font-medium text-slate-800">How this is calculated</summary><p className="mt-2">Each point is worth {WEIGHT.dealbreaker} if it must be settled before starting, {WEIGHT.important} if it is important and {WEIGHT.later} if it can wait. Confirmed points earn full marks, unclear or contradicted points earn half, and missing points earn nothing. Right now that is {r.earned} out of {r.possible}. It measures how complete the brief is, not whether the project will succeed.</p></details>
  </Card>
}
