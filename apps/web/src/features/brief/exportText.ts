import { workerName, type ChecklistItem } from '@briefready/shared'
import type { Project } from '../../store/logic/types'
import { openQuestions } from '../../store/logic/reconcile'
import { buildBrief, TBC, type Brief } from './buildBrief'

export type Format = 'text' | 'markdown'
export const groupsOf = (p: Project): [ChecklistItem['group'], string][] => [['freelancer', `${workerName(p.projectType)} tasks`], ['client', 'Client responsibilities'], ['clarification', 'Waiting for an answer'], ['acceptance', 'Acceptance tests']]
export const lineFor = (i: Brief['sections'][number]['items'][number]) => `${i.text}${i.edited ? ' (Added by you)' : ''}`

export function briefText(p: Project, f: Format) {
  const h = (s: string) => (f === 'markdown' ? `## ${s}` : s.toUpperCase())
  const top = f === 'markdown' ? '# Project brief' : 'PROJECT BRIEF'
  return [top, ...buildBrief(p).sections.filter(s => s.key !== 'questions').map(s => {
    const none = s.key === 'pending' ? 'Nothing is waiting' : s.key === 'exclusions' ? 'Nothing has been excluded' : TBC
    const lines = s.items.length ? s.items.map(i => `- ${lineFor(i)}${i.quote && i.status === 'confirmed' ? `\n  ${i.source}: “${i.quote}”` : ''}`) : [none]
    return `${h(s.title)}\n${f === 'markdown' ? '\n' : ''}${lines.join('\n')}`
  })].join('\n\n')
}
export function checklistText(p: Project, f: Format) {
  return groupsOf(p).map(([g, title]) => {
    const items = p.checklist.filter(i => i.group === g)
    return `${f === 'markdown' ? `## ${title}\n` : title.toUpperCase()}\n${items.length ? items.map(i => `${f === 'markdown' ? '- ' : ''}[${i.done ? 'x' : ' '}] ${i.text}${i.proposed ? ' (proposed, not agreed yet)' : ''}`).join('\n') : 'Nothing here yet'}`
  }).join('\n\n')
}
export const questionsText = (p: Project, limit = Infinity) => openQuestions(p).slice(0, limit).map((q, i) => `${i + 1}. ${q.text}`).join('\n') || 'No open questions'
export const everythingText = (p: Project, f: Format) => [briefText(p, f), f === 'markdown' ? '# Checklist' : 'CHECKLIST', checklistText(p, f), f === 'markdown' ? '# Questions for the client' : 'QUESTIONS FOR THE CLIENT', questionsText(p)].join('\n\n')
