import type { AnalysisResult, Contradiction, Question, Requirement } from '@briefready/shared'
import type { HistoryEvent, Project } from './types'
import { guardEvidence, messageLabel } from './evidence'
import { isSingle, normal } from './topics'

const evidence = (r: Requirement) => ({ messageId: r.messageId!, start: r.start!, end: r.end!, quote: r.quote! })
type Note = Omit<HistoryEvent, 'id' | 'at'>

/**
 * Joins a fresh analysis with what the project already knows.
 *  - keeps requirement ids stable, so edits, corrections and approvals stay attached
 *  - lets a later message settle something that was missing or unclear
 *  - never overwrites something confirmed: a later, different statement becomes a contradiction
 */
export function reconcile(p: Project, result: AnalysisResult): { project: Project; notes: Note[] } {
  const notes: Note[] = []
  const aliases = { ...p.aliases }
  const alternatives = { ...p.alternatives }
  const contradictions: Contradiction[] = []
  const removed = new Set(p.removedIds)
  const before = new Map(p.requirements.map(r => [r.id, r]))
  const order = (r: Requirement) => p.messages.find(m => m.id === r.messageId)?.order ?? Infinity
  const out = new Map<string, Requirement>()
  const slot = new Map<string, string>()

  const effective = (r: Requirement): Requirement => ({ ...r, ...p.overrides[r.id]?.patch, ...p.corrections[r.id], id: r.id })
  const found = result.requirements.map(r => guardEvidence(r, p.messages)).sort((a, b) => order(a) - order(b))

  for (const r of found.filter(x => x.status !== 'missing')) {
    if (removed.has(r.id)) continue
    if (!isSingle(r.category)) { out.set(r.id, r); continue }

    const known = aliases[r.id]
    const currentId = slot.get(r.category)
    if (!currentId) {
      const earlier = known ? undefined : p.requirements.find(x => x.category === r.category && x.id !== r.id && !before.has(r.id))
      const id = known ?? earlier?.id ?? r.id
      if (earlier) {
        aliases[r.id] = earlier.id
        if (earlier.status !== 'confirmed' && r.status === 'confirmed') notes.push(resolved(r, earlier.id))
      }
      out.set(id, { ...r, id }); slot.set(r.category, id)
      continue
    }

    const raw = out.get(currentId)!
    const current = effective(raw)
    if (raw.messageId === r.messageId) { out.set(r.id, r); continue } // same message: the engine reports these conflicts
    if (current.status !== 'confirmed') {
      if (r.status !== 'confirmed') { out.set(currentId, { ...r, id: currentId }); aliases[r.id] = currentId; continue }
      if (before.get(currentId)?.status !== 'confirmed') notes.push(resolved(r, currentId))
      aliases[r.id] = currentId
      out.set(currentId, { ...r, id: currentId })
      continue
    }
    const settledAt = p.overrides[currentId]?.afterOrder ?? order(raw)
    if (order(r) <= settledAt || normal(r.quote) === normal(current.quote)) continue
    if (r.status !== 'confirmed') { out.set(r.id, { ...r, needsReview: true }); continue }

    const id = `later:${currentId}:${r.id}`
    const old = p.contradictions.find(c => c.id === id)
    if (current.messageId && current.quote) {
      contradictions.push(old ?? { id, state: 'open', evidenceA: evidence(current), evidenceB: evidence(r), explanation: `A later message gives a different answer for “${current.title}”. The earlier answer has been kept.` })
    } else {
      out.set(r.id, { ...r, status: 'unclear', needsReview: true })
    }
    alternatives[id] = r
    if (!old) notes.push({ type: 'conflict', text: `${messageLabel(r.messageId, p.messages)} disagrees with “${current.title}”. Nothing was changed.`, requirementId: currentId, messageId: r.messageId! })
  }

  for (const r of found.filter(x => x.status === 'missing')) {
    if (removed.has(r.id) || (isSingle(r.category) && slot.has(r.category))) continue
    out.set(r.id, r)
  }
  // Items that did not come from this analysis: accepted scope changes, flagged sources and the user's own items.
  const changeIds = new Set(p.messages.filter(m => m.kind === 'change_request').map(m => m.id))
  for (const r of p.requirements) {
    if (out.has(r.id) || removed.has(r.id)) continue
    if ((r.messageId && changeIds.has(r.messageId)) || p.staleIds.includes(r.id) || p.overrides[r.id]?.basis === 'approved' || p.overrides[r.id]?.basis === 'client_answer') out.set(r.id, r)
  }

  const requirements = [...out.values()].map(effective)
  const byId = new Map(requirements.map(r => [r.id, r]))
  for (const c of result.contradictions) contradictions.push(p.contradictions.find(x => x.id === c.id) ?? c)
  for (const c of p.contradictions) if (c.state === 'resolved' && !contradictions.some(x => x.id === c.id)) contradictions.push(c)

  function resolved(r: Requirement, id: string): Note {
    return { type: 'resolved', text: `${messageLabel(r.messageId, p.messages)} settled “${before.get(id)?.title ?? r.title}”: “${r.quote}”`, requirementId: id, messageId: r.messageId! }
  }
  const project: Project = {
    ...p, mode: p.mode === 'sample' && result.mode === 'quick' ? 'sample' : result.mode, aliases, alternatives, contradictions, requirements,
    ambiguities: result.ambiguities.map(a => ({ ...a, requirementId: aliases[a.requirementId] ?? a.requirementId })).filter(a => byId.get(a.requirementId)?.status === 'unclear'),
    questions: syncQuestions(p, result.questions.map(q => ({ ...q, requirementId: aliases[q.requirementId] ?? q.requirementId })), requirements),
  }
  return { project, notes }
}

/** Keeps the user's wording, order and answers; never re-asks something already settled. */
export function syncQuestions(p: Project, fresh: Question[], requirements: Requirement[]): Question[] {
  const byId = new Map(requirements.map(r => [r.id, r]))
  const list = new Map(p.questions.map(q => [q.id, q]))
  for (const q of fresh) if (!list.has(q.id)) list.set(q.id, { ...q, order: list.size })
  for (const r of requirements) {
    if (r.status === 'confirmed' || !r.clarificationQuestion) continue
    if ([...list.values()].some(q => q.requirementId === r.id || (q.state === 'open' && normal(q.text) === normal(r.clarificationQuestion)))) continue
    list.set(`q:${r.id}`, { id: `q:${r.id}`, requirementId: r.id, text: r.clarificationQuestion, type: 'text', priority: r.priority, order: list.size, state: 'open' })
  }
  return [...list.values()].flatMap(q => {
    const extra = q.id.startsWith('dep:') || q.id.startsWith('own:')
    const r = byId.get(q.requirementId)
    if (!r) return extra || q.state !== 'open' ? [q] : []
    if (extra) return [q]
    if (r.status === 'confirmed' && q.state === 'open') return [{ ...q, state: 'answered' as const, answer: r.quote ?? r.description }]
    return [q]
  })
}
const RANK = { dealbreaker: 0, important: 1, later: 2 }
export const openQuestions = (p: Pick<Project, 'questions'>) =>
  p.questions.filter(q => q.state === 'open').sort((a, b) => RANK[a.priority] - RANK[b.priority] || a.order - b.order)
