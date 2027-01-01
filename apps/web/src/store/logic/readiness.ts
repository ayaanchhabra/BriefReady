import type { Requirement } from '@briefready/shared'
import type { Project } from './types'

export const WEIGHT = { dealbreaker: 3, important: 2, later: 1 } as const
/** Requirements touched by an open contradiction cannot count as settled. */
export function inConflict(r: Requirement, p: Project) {
  return p.contradictions.some(c => c.state === 'open' && (c.id.startsWith(`later:${r.id}:`) || [c.evidenceA, c.evidenceB].some(e => r.messageId === e.messageId && r.start !== null && r.start < e.end && r.end! > e.start)))
}
export function readiness(p: Project) {
  const settled = (r: Requirement) => r.status === 'confirmed' && !r.needsReview && !inConflict(r, p)
  let earned = 0, possible = 0
  for (const r of p.requirements) {
    const w = WEIGHT[r.priority]
    possible += w
    earned += settled(r) ? w : r.status === 'missing' ? 0 : w / 2
  }
  const count = (s: Requirement['status']) => p.requirements.filter(r => r.status === s).length
  const blockers = p.requirements.filter(r => r.priority === 'dealbreaker' && !settled(r))
  const open = p.contradictions.filter(c => c.state === 'open')
  const tasks = p.checklist.filter(i => i.group !== 'clarification' && !i.proposed)
  return {
    score: possible ? Math.floor((earned / possible) * 100) : 0, earned, possible,
    total: p.requirements.length, confirmed: count('confirmed'), unclear: count('unclear'), missing: count('missing'),
    contradictions: open.length, blockers,
    matching: p.decisions.filter(d => d.match === 'matching').length,
    conflicting: p.decisions.filter(d => d.match === 'conflicting').length,
    tasksDone: tasks.filter(i => i.done).length, tasks: tasks.length,
    pendingChanges: p.scopeChanges.filter(c => ['pending', 'discuss', 'deferred'].includes(c.state) && c.type !== 'included').length,
    warnings: [
      ...blockers.map(r => `${r.title} must be settled before you quote or start`),
      ...(open.length ? [`${open.length} contradiction${open.length > 1 ? 's' : ''} still open`] : []),
      ...(p.staleIds.length ? [`${p.staleIds.length} item${p.staleIds.length > 1 ? 's have' : ' has'} changed source wording`] : []),
    ],
  }
}
