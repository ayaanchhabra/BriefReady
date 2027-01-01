import type { Priority } from '@briefready/shared'
import type { Project } from './types'
import { messageLabel } from './evidence'
import { textOf, topicsOf } from './topics'

export type RiskType = 'scope' | 'deadline' | 'workload' | 'profitability'
export interface Risk { id: string; type: RiskType; requirementId: string; title: string; quote: string | null; source: string; why: string; interpretations: string[]; extraWork: string[]; question: string | null; priority: Priority }

const KIND: Record<string, [RiskType, string]> = {
  deadline: ['deadline', 'Without an exact date, each side may plan for a different one.'],
  budget: ['profitability', 'You could plan more work than the client expects to pay for.'],
  revision_limit: ['profitability', 'The client may expect unlimited changes.'],
  maintenance: ['profitability', 'The client may expect free support after delivery.'],
  content_ownership: ['deadline', 'Work can stop while you wait for text or photos.'],
  page_count: ['workload', 'Each extra page adds design, content and testing work.'],
  design: ['workload', 'You may redo the design if the client pictured something else.'],
  domain_hosting: ['scope', 'Buying and setting up hosting may land on you.'],
  timeline: ['deadline', 'Nobody knows when the whole project must be finished.'],
  phases: ['deadline', 'The client may expect everything at once.'],
  approvals: ['deadline', 'Work can stop for months while a permit is missing.'],
  land: ['deadline', 'Work cannot start before the land is ready.'],
  funding: ['profitability', 'Work may start before the money is approved.'],
  data: ['workload', 'Old or unclean data can take longer than the rest of the work.'],
  integrations: ['workload', 'Each connected system adds building and testing work.'],
  approver: ['deadline', 'Without one person who decides, answers take longer.'],
  measure: ['scope', 'Without a number, each side can judge the result differently.'],
  safety: ['scope', 'Rules found late can change the whole design.'],
  acceptance: ['scope', 'Without a finish line, the project can keep growing.'],
}
/** For the freelancer only. Nothing in the brief, exports, messages or client links may import this file. */
export function findRisks(p: Project): Risk[] {
  const risks: Risk[] = []
  for (const r of p.requirements) {
    if (r.category === 'exclusion') continue
    const topics = topicsOf(textOf(r))
    const undecided = topics.flatMap(t => t.nodes.filter(x => { const s = p.dependencies[`${r.id}:${t.key}.${x.key}`]; return s !== 'not_required' }).map(x => x.label))
    const open = r.status !== 'confirmed' || r.needsReview
    if (!open && !undecided.length) continue
    const [type, why] = KIND[r.category] ?? (['scope', open ? 'The request can be read in more than one way.' : 'The client asked for this, but not how it should work.'] as [RiskType, string])
    const a = p.ambiguities.find(x => x.requirementId === r.id)
    risks.push({
      id: `risk:${r.id}`, type, requirementId: r.id, title: r.title, quote: r.quote, source: messageLabel(r.messageId, p.messages), why,
      interpretations: a?.interpretations.length ? a.interpretations : topics.flatMap(t => t.interpretations),
      extraWork: undecided, question: r.clarificationQuestion ?? topics[0]?.nodes[0].question ?? null, priority: open ? r.priority : 'important',
    })
  }
  const rank = { dealbreaker: 0, important: 1, later: 2 }
  return risks.sort((a, b) => rank[a.priority] - rank[b.priority])
}
