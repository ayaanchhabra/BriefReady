import type { Message, Requirement } from '@briefready/shared'
import type { AcceptedChange } from './types'
import { guardEvidence } from './evidence'
import { isSingle, normal, textOf, topicsOf, words } from './topics'

const share = (a: Requirement, b: Requirement) => {
  const ta = topicsOf(textOf(a)).map(t => t.key), tb = topicsOf(textOf(b)).map(t => t.key)
  if (ta.some(k => tb.includes(k))) return true
  const wa = words(a.quote ?? a.title), wb = words(b.quote ?? b.title)
  const common = [...wa].filter(w => wb.has(w)).length
  return common > 0 && common / Math.min(wa.size, wb.size) >= 0.6
}

/** Compares one new message with the agreed scope. Things the message does not mention are never treated as removed. */
export function compareScope(message: Message, found: Requirement[], agreed: Requirement[]): AcceptedChange[] {
  const said = found.map(r => guardEvidence(r, [message])).filter(r => r.status !== 'missing' && r.messageId === message.id)
  const make = (r: Requirement, type: AcceptedChange['type'], reason: string, original?: Requirement): AcceptedChange => ({
    id: `chg:${r.id}`, type, reason, requirement: r, originalRequirementId: original?.id,
    newEvidence: { messageId: message.id, start: r.start!, end: r.end!, quote: r.quote! },
    affectedIds: [...new Set([...(original ? [original.id] : []), ...agreed.filter(a => a.status === 'confirmed' && a.category !== 'exclusion' && share(a, r)).map(a => a.id)])],
    state: 'pending',
  })
  const live = agreed.filter(a => a.status === 'confirmed')
  if (!said.length) {
    const start = message.text.length - message.text.trimStart().length, quote = message.text.trim()
    return [make({ id: `${message.id}:whole`, title: 'Unrecognised request', category: 'other', status: 'unclear', description: '', quote, messageId: message.id, start, end: start + quote.length, clarificationQuestion: 'Could you say exactly what you would like changed?', priority: 'important', relatedIds: [], detectedBy: 'rules', needsReview: true }, 'needs_clarification', 'We could not tell what this asks for.')]
  }
  return said.map(r => {
    if (r.category === 'exclusion') {
      const target = agreed.find(a => a.status !== 'missing' && a.category !== 'exclusion' && share(a, r))
      if (target) return make(r, 'removed', 'The client says this is no longer needed.', target)
      const same = live.find(a => a.category === 'exclusion' && share(a, r))
      return same ? make(r, 'included', 'This was already excluded.', same) : make(r, 'new', 'This adds a new exclusion.')
    }
    const excluded = live.find(a => a.category === 'exclusion' && share(a, r))
    if (excluded) return make(r, 'reversed_exclusion', 'The agreed scope left this out.', excluded)
    if (isSingle(r.category)) {
      const now = agreed.find(a => a.category === r.category)
      if (r.status === 'unclear' || r.needsReview) return make(r, 'needs_clarification', 'This wording can mean several things.', now)
      if (!now) return make(r, 'new', 'This was not part of the agreed scope.')
      return normal(now.quote ?? now.description) === normal(r.quote) ? make(r, 'included', 'This matches what was agreed.', now) : make(r, 'modified', 'This differs from what was agreed.', now)
    }
    const same = live.find(a => a.category !== 'exclusion' && !isSingle(a.category) && share(a, r))
    if (same) return make(r, 'included', 'This looks like something already agreed. Check that nothing extra is meant.', same)
    if (r.status === 'unclear' || r.needsReview) return make(r, 'needs_clarification', 'This wording can mean several things.')
    return make(r, 'new', 'This was not part of the agreed scope.')
  })
}
/** Suggested follow-up work. These are possibilities to discuss, never estimates. */
export const possibleWork = (r: Requirement) => topicsOf(textOf(r)).flatMap(t => t.nodes.map(x => x.label))
