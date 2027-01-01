import type { AnalysisResult, Contradiction, Question, Requirement } from '@briefready/shared'
import type { HistoryEvent, Project } from './types'
import { answerType, repeats, saidAgain } from '@briefready/nlp-engine'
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
  const overrides = { ...p.overrides }
  const removed = new Set(p.removedIds)
  const before = new Map(p.requirements.map(r => [r.id, r]))
  const order = (r: Requirement) => p.messages.find(m => m.id === r.messageId)?.order ?? Infinity
  const changeIds = new Set(p.messages.filter(m => m.kind === 'change_request').map(m => m.id))
  /** Points like "website.page_count" belong to one kind of project. */
  const otherType = (id: string) => { const type = /^([a-z_]+)\.[a-z_]+$/i.exec(id)?.[1]; return !!type && type !== result.projectType }
  const isSettled = (id: string) => overrides[id]?.patch.status === 'confirmed'
  const out = new Map<string, Requirement>()
  const slot = new Map<string, string>()

  const effective = (r: Requirement): Requirement => ({ ...r, ...overrides[r.id]?.patch, ...p.corrections[r.id], id: r.id })
  // Accepted scope changes count like any other statement, so a later reply is compared with them too.
  const accepted = p.requirements.filter(r => r.messageId && changeIds.has(r.messageId) && !overrides[r.id] && !p.staleIds.includes(r.id) && !result.requirements.some(x => x.id === r.id))
  const found = [...result.requirements, ...accepted].map(r => guardEvidence(r, p.messages)).sort((a, b) => order(a) - order(b))

  for (const r of found.filter(x => x.status !== 'missing')) {
    if (removed.has(r.id)) continue
    if (!isSingle(r.category)) {
      // The same thing said again in a later message is not a second point.
      const same = [...out.values()].find(x => x.messageId !== r.messageId && repeats(x, r))
      if (!same) { out.set(r.id, r); continue }
      aliases[r.id] = same.id
      if (effective(same).status !== 'confirmed' && r.status === 'confirmed') {
        if (before.get(same.id)?.status !== 'confirmed') notes.push(resolved(r, same.id))
        out.set(same.id, { ...r, id: same.id })
      } else out.set(same.id, saidAgain(same, r))
      continue
    }

    const known = aliases[r.id]
    let currentId = slot.get(r.category)
    if (!currentId) {
      // An answer from a check-in, or wording both sides approved, is not in this analysis. It still came first.
      const held = p.requirements.find(x => x.category === r.category && x.id !== (aliases[r.id] ?? r.id) && isSettled(x.id) && !otherType(x.id) && !removed.has(x.id))
      if (held) { out.set(held.id, held); slot.set(r.category, held.id); currentId = held.id }
    }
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
    // The client answered this directly, so what was written before that answer no longer counts.
    if (overrides[currentId]?.basis === 'client_answer' && current.status === 'confirmed' && order(r) <= overrides[currentId].afterOrder) continue
    if (raw.messageId === r.messageId) { out.set(r.id, r); continue } // same message: the engine reports these conflicts
    if (current.status !== 'confirmed') {
      // A newer statement replaces an answer that settled nothing, such as "no, that is not the date".
      if (overrides[currentId] && order(r) > overrides[currentId].afterOrder) delete overrides[currentId]
      if (r.status !== 'confirmed') { out.set(currentId, { ...r, id: currentId }); aliases[r.id] = currentId; continue }
      if (before.get(currentId)?.status !== 'confirmed') notes.push(resolved(r, currentId))
      aliases[r.id] = currentId
      out.set(currentId, { ...r, id: currentId })
      continue
    }
    const settledAt = overrides[currentId]?.afterOrder ?? order(raw)
    if (order(r) <= settledAt || normal(r.quote) === normal(current.quote)) continue
    if (r.status !== 'confirmed') { if (![...out.values()].some(x => x.category === r.category && normal(x.quote) === normal(r.quote))) out.set(r.id, { ...r, needsReview: true }); continue }

    const id = `later:${currentId}:${r.id}`
    const old = p.contradictions.find(c => c.id === id)
    // Wording that both sides approved has no quote from one message, so the wording itself is shown.
    const first = current.messageId && current.quote ? evidence(current) : { messageId: '', start: 0, end: 0, quote: current.description }
    contradictions.push(old ?? { id, state: 'open', evidenceA: first, evidenceB: evidence(r), explanation: `A later message gives a different answer for “${current.title}”. The earlier answer has been kept.` })
    alternatives[id] = r
    if (!old) notes.push({ type: 'conflict', text: `${messageLabel(r.messageId, p.messages)} disagrees with “${current.title}”. Nothing was changed.`, requirementId: currentId, messageId: r.messageId! })
  }

  for (const r of found.filter(x => x.status === 'missing')) {
    if (removed.has(r.id) || (isSingle(r.category) && slot.has(r.category))) continue
    // The same decision under another kind of project keeps its answer.
    const answered = overrides[r.id] ? undefined : p.requirements.find(x => x.category === r.category && x.id !== r.id && otherType(x.id) && isSettled(x.id))
    if (answered) overrides[r.id] = overrides[answered.id]
    out.set(r.id, r)
  }
  // Items that did not come from this analysis: accepted scope changes, flagged sources and the user's own items.
  for (const r of p.requirements) {
    if (out.has(r.id) || removed.has(r.id) || (r.id in aliases && out.has(aliases[r.id])) || otherType(r.id)) continue
    if (r.id.startsWith('picked:') ? p.messages.some(m => m.id === r.messageId) && !p.archivedMessageIds.includes(r.messageId!) : (r.messageId && changeIds.has(r.messageId)) || p.staleIds.includes(r.id) || overrides[r.id]?.basis === 'approved' || isSettled(r.id)) out.set(r.id, r)
  }

  const requirements = [...out.values()].map(effective)
  const byId = new Map(requirements.map(r => [r.id, r]))
  // Both sides must still count. A point that was removed, or a later statement that is already shown as a conflict, is not reported twice.
  const at = (list: Requirement[], e: Contradiction['evidenceA']) => list.flatMap(r => [r, ...(r.also ?? [])]).some(x => x.messageId === e.messageId && x.start! < e.end && x.end! > e.start)
  const counts = (e: Contradiction['evidenceA']) => at(requirements, e) || !at(found, e)
  for (const c of result.contradictions) if (counts(c.evidenceA) && counts(c.evidenceB)) contradictions.push(p.contradictions.find(x => x.id === c.id) ?? c)
  for (const c of p.contradictions) if (c.state === 'resolved' && !contradictions.some(x => x.id === c.id)) contradictions.push(c)

  function resolved(r: Requirement, id: string): Note {
    return { type: 'resolved', text: `${messageLabel(r.messageId, p.messages)} settled “${before.get(id)?.title ?? r.title}”: “${r.quote}”`, requirementId: id, messageId: r.messageId! }
  }
  const project: Project = {
    ...p, mode: p.mode === 'sample' && result.mode === 'quick' ? 'sample' : result.mode, aliases, alternatives, overrides, contradictions, requirements,
    ambiguities: result.ambiguities.map(a => ({ ...a, requirementId: aliases[a.requirementId] ?? a.requirementId })).filter(a => byId.get(a.requirementId)?.status === 'unclear'),
    questions: syncQuestions(p, result.questions.map(q => ({ ...q, requirementId: aliases[q.requirementId] ?? q.requirementId })), requirements),
  }
  return { project, notes }
}

/** A date is asked with a calendar and a choice with its options, also when the question was made here. */
const answerKind = (text: string) => { const a = answerType(text); return a ? { type: a.type, ...(a.options ? { options: a.options } : {}) } : {} }
/** Keeps the user's wording, order and answers; never re-asks something already settled. */
export function syncQuestions(p: Project, fresh: Question[], requirements: Requirement[]): Question[] {
  const byId = new Map(requirements.map(r => [r.id, r]))
  const list = new Map(p.questions.map(q => [q.id, q]))
  for (const q of fresh) if (!list.has(q.id)) list.set(q.id, { ...q, order: list.size })
  for (const r of requirements) {
    if (r.status === 'confirmed' || !r.clarificationQuestion) continue
    if ([...list.values()].some(q => q.requirementId === r.id || (q.state === 'open' && normal(q.text) === normal(r.clarificationQuestion)))) continue
    list.set(`q:${r.id}`, { id: `q:${r.id}`, requirementId: r.id, text: r.clarificationQuestion, type: 'text', ...answerKind(r.clarificationQuestion), priority: r.priority, order: list.size, state: 'open' })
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
