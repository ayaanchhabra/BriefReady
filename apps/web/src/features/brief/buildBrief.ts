import { isDomain, workerName, type Requirement, type Status } from '@briefready/shared'
import type { Project, SectionKey } from '../../store/logic/types'
import { messageLabel } from '../../store/logic/evidence'
import { openQuestions } from '../../store/logic/reconcile'
import { normal } from '../../store/logic/topics'
import { inConflict } from '../../store/logic/readiness'

export const TBC = 'To be confirmed'
export interface BriefItem { key: string; text: string; status: Status | 'manual'; quote: string | null; source: string; edited: boolean; manualId?: string; requirementId?: string }
export interface BriefSection { key: SectionKey; title: string; items: BriefItem[]; canAdd: boolean }
export interface Brief { sections: BriefSection[]; type: string }

const TITLES: [SectionKey, string][] = [
  ['title', 'Project title'], ['objective', 'Objective'], ['scope', 'Scope'], ['deliverables', 'Confirmed deliverables'], ['functionality', 'Confirmed functionality'],
  ['client', 'Client responsibilities'], ['freelancer', 'Freelancer responsibilities'], ['constraints', 'Constraints'], ['deadline', 'Deadline'], ['budget', 'Budget'],
  ['exclusions', 'Not included'], ['design', 'Approved design preferences'], ['acceptance', 'Acceptance criteria'], ['pending', 'Pending decisions'], ['questions', 'Questions for the client'],
]
const PLACE: Record<string, SectionKey> = {
  objective: 'objective', deliverable: 'deliverables', page: 'deliverables', pages: 'deliverables', page_count: 'scope', feature: 'functionality', functionality: 'functionality',
  client_responsibility: 'client', content: 'client', content_ownership: 'client', freelancer_responsibility: 'freelancer', constraint: 'constraints', deadline: 'deadline', timeline: 'deadline', start_date: 'deadline', budget: 'budget',
  exclusion: 'exclusions', design: 'design', acceptance: 'acceptance',
}
/** "Page count: 5 pages" when the title does not already say it, otherwise just the title. */
export function requirementText(r: Requirement) {
  const value = r.quote ?? r.description
  if (['deadline', 'budget', 'design', 'acceptance'].includes(r.category)) return value ? value[0].toUpperCase() + value.slice(1) : r.title
  return !value || r.detectedBy === 'user' || ` ${normal(r.title)} `.includes(` ${normal(value)} `) ? r.title : `${r.title}: ${value}`
}

/** Client-safe by construction: this file must never import the risk radar. */
export function buildBrief(p: Project): Brief {
  const settled = (r: Requirement) => r.status === 'confirmed' && !r.needsReview && !inConflict(r, p)
  const item = (r: Requirement): BriefItem => {
    const edited = p.edits[r.id] !== undefined
    const both = p.overrides[r.id]?.basis === 'approved', look = r.id.startsWith('look:')
    const base = both ? (r.category === 'deadline' || r.category === 'budget' ? r.description : `${r.title}: ${r.description}`) : requirementText(r)
    return { key: r.id, requirementId: r.id, text: p.edits[r.id] ?? base, status: 'confirmed', quote: r.quote, edited, source: r.quote ? messageLabel(r.messageId, p.messages) : look ? 'Approved in Choose the look' : both ? 'Approved by both sides' : 'Confirmed by you' }
  }
  const fixed = (key: SectionKey): BriefItem[] => (p.edits[key] ? [{ key, text: p.edits[key], status: 'manual', quote: null, source: '', edited: true }] : [])
  const sections = TITLES.map(([key, title]): BriefSection => {
    let items: BriefItem[] = []
    if (key === 'title') items = fixed('title')
    else if (key === 'pending') items = p.requirements.filter(r => !settled(r)).map(r => ({ key: `pending:${r.id}`, requirementId: r.id, text: `${r.title}: ${r.status === 'unclear' && r.quote ? `“${r.quote}” is unclear` : TBC}`, status: r.status === 'confirmed' ? 'unclear' : r.status, quote: r.quote, source: messageLabel(r.messageId, p.messages), edited: false }))
    else if (key === 'questions') items = openQuestions(p).map(q => ({ key: q.id, text: q.text, status: 'missing', quote: null, source: '', edited: false }))
    else {
      items = p.requirements.filter(r => settled(r) && (PLACE[r.category] ?? 'scope') === key).map(item)
      if (key === 'acceptance') items.push(...p.checklist.filter(i => i.group === 'acceptance' && !i.proposed).map((i): BriefItem => ({ key: i.id, text: i.text, status: 'manual', quote: null, source: 'Approved by you', edited: false })))
    }
    items.push(...p.manualItems.filter(m => m.section === key).map((m): BriefItem => ({ key: m.id, manualId: m.id, text: m.text, status: 'manual', quote: null, source: '', edited: true })))
    return { key, title: key === 'freelancer' ? `${workerName(p.projectType)} responsibilities` : key === 'deadline' && isDomain(p.projectType) ? 'Dates and project length' : title, items, canAdd: !['title', 'pending', 'questions', 'acceptance'].includes(key) }
  })
  return { sections, type: p.projectType.replaceAll('_', ' ') }
}
