import type { AcceptedChange, Project } from '../../store/logic/types'
import { openQuestions } from '../../store/logic/reconcile'
import { buildBrief, TBC } from './buildBrief'

export const PURPOSES = { clarify: 'Ask questions', confirm: 'Confirm what is agreed', scope: 'Discuss a scope change', approval: 'Chase an approval', deadline: 'Agree the deadline', handover: 'Hand over the work', extra: 'Discuss extra work' } as const
export const TONES = { whatsapp: 'WhatsApp Short', email: 'Professional Email', friendly: 'Friendly', firm: 'Direct/Firm' } as const
export type Purpose = keyof typeof PURPOSES
export type Tone = keyof typeof TONES

/** Nothing is on hold when the work is handed over or when the agreed points are only repeated. */
const PAUSES = new Set<Purpose>(['clarify', 'scope', 'approval', 'deadline', 'extra'])

const change = (c: AcceptedChange) => ({
  included: `“${c.newEvidence.quote}” looks like part of what we agreed.`, new: `“${c.newEvidence.quote}” is new, so it is not in the agreed scope.`,
  modified: `“${c.newEvidence.quote}” changes something we already agreed.`, removed: `You asked to take something out: “${c.newEvidence.quote}”.`,
  reversed_exclusion: `“${c.newEvidence.quote}” was left out of the agreed scope.`, needs_clarification: `“${c.newEvidence.quote}” could mean a few different things.`,
}[c.type])

/** Drafts only. Nothing is ever sent from here, and private risk notes are never used. */
export function draftMessage(p: Project, purpose: Purpose, tone: Tone): string {
  const brief = buildBrief(p)
  const list = (s: string[]) => s.map((x, i) => (tone === 'whatsapp' ? `• ${x}` : `${i + 1}. ${x}`)).join('\n')
  const qs = openQuestions(p).slice(0, 5).map(q => q.text)
  const agreed = brief.sections.filter(s => ['deliverables', 'functionality', 'client', 'scope', 'design', 'exclusions'].includes(s.key)).flatMap(s => s.items.filter(i => i.status === 'confirmed').map(i => i.text))
  const deadline = brief.sections.find(s => s.key === 'deadline')!.items.find(i => i.status === 'confirmed' && !i.key.includes(':start_date:'))?.text
  const changes = p.scopeChanges.filter(c => ['pending', 'discuss'].includes(c.state))
  const waiting = [...p.decisions.filter(d => d.finalWording && d.approvedBy.length < 2).map(d => `${p.requirements.find(r => r.id === d.requirementId)?.title}: ${d.finalWording}`), ...p.checklist.filter(i => i.proposed).map(i => i.text)]
  const tests = p.checklist.filter(i => i.group === 'acceptance' && !i.proposed).map(i => i.text)

  const [subject, intro, body, ask]: [string, string, string, string] = {
    clarify: ['A few questions before we start', 'I want to build what you have in mind, so I need a few answers first.', qs.length ? list(qs) : 'I have no open questions right now.', qs.length ? 'Short answers are fine.' : ''],
    confirm: ['What we have agreed so far', 'Here is what I have noted from your messages.', agreed.length ? list(agreed) : 'Nothing is confirmed yet.', 'Please tell me if anything is wrong or missing.'],
    scope: ['Your latest request', 'I compared your latest message with what we agreed.', changes.length ? list(changes.map(change)) : 'There are no open changes.', changes.length ? 'I will only start on these once we agree how they affect the work and the date.' : ''],
    approval: ['Waiting for your approval', 'I need your go-ahead on these before I continue.', waiting.length ? list(waiting) : 'Nothing is waiting for approval.', waiting.length ? 'Please reply “approved”, or tell me what to change.' : ''],
    deadline: ['The delivery date', deadline ? `I have noted the deadline as: ${deadline}.` : 'We have not agreed an exact delivery date yet.', '', deadline ? 'Please confirm that this is right.' : 'What exact date do you need this by?'],
    handover: ['Your project is ready to check', 'The work is ready for you to look at.', tests.length ? `Here is what we agreed to check:\n${list(tests)}` : `Acceptance checks: ${TBC}`, 'Please test it and tell me what you find.'],
    extra: ['Extra work', 'Some of what you asked for goes beyond our agreed scope.', changes.length ? list(changes.filter(c => c.type !== 'included').map(change)) : 'There are no extra items right now.', 'We can add it with an updated scope, or leave it for later. Which would you prefer?'],
  }[purpose] as [string, string, string, string]

  const open = { whatsapp: 'Hi!', email: 'Hello [client name],', friendly: 'Hi [client name], hope you’re doing well!', firm: 'Hello [client name],' }[tone]
  const close = { whatsapp: '', email: 'Kind regards,\n[your name]', friendly: 'Thanks so much!\n[your name]', firm: `${PAUSES.has(purpose) ? 'I will pause this part until I hear from you.\n\n' : ''}[your name]` }[tone]
  return [tone === 'email' || tone === 'firm' ? `Subject: ${subject}` : '', open, tone === 'whatsapp' ? '' : intro, body, ask, close].filter(Boolean).join('\n\n')
}
