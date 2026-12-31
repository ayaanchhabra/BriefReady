import type { ChecklistItem, Requirement } from '@briefready/shared'
import { textOf, topicsOf } from './topics'

const BUILD = new Set(['deliverable', 'feature', 'functionality', 'page', 'pages'])
/** Rebuilds automatic items from the requirements and keeps the user's ticks, wording and approvals. */
export function syncChecklist(old: ChecklistItem[], requirements: Requirement[]): ChecklistItem[] {
  const fresh: ChecklistItem[] = []
  const add = (r: Requirement, group: ChecklistItem['group'], n: number, text: string, proposed = false) =>
    fresh.push({ id: `${r.id}:${group}:${n}`, requirementId: r.id, group, text, proposed, done: false })
  for (const r of requirements) {
    if (r.status !== 'confirmed' || r.needsReview) { add(r, 'clarification', 0, r.clarificationQuestion ?? `Check “${r.title}” with the client`); continue }
    if (r.category === 'exclusion') continue
    if (r.category === 'client_responsibility' || (r.category === 'content' && /\bI(’|')?(ll| will)\b|\bwe(’|')?(ll| will)\b/i.test(r.quote ?? ''))) add(r, 'client', 0, r.title)
    else if (r.category === 'freelancer_responsibility' || BUILD.has(r.category)) {
      add(r, 'freelancer', 0, r.title)
      if (BUILD.has(r.category)) topicsOf(textOf(r)).flatMap(t => t.acceptance).forEach((t, i) => add(r, 'acceptance', i, t, true))
    }
  }
  const saved = new Map(old.map(i => [i.id, i]))
  const merged = fresh.map(i => { const s = saved.get(i.id); return s ? { ...i, text: s.group === 'clarification' && !s.done ? (s.text || i.text) : s.text, proposed: i.proposed && s.proposed, done: s.done } : i })
  return [...merged, ...old.filter(i => i.id.startsWith('own:'))]
}
