import type { Message, Requirement } from '@briefready/shared'
import type { AcceptedChange } from './types'
import { guardEvidence } from './evidence'
import { isLarge, isSingle, normal, textOf, topicsOf, words } from './topics'

const share = (a: Requirement, b: Requirement) => {
  // Two features about payments are the same work. Two buildings are not.
  const ta = topicsOf(textOf(a)).filter(t => !isLarge(t)).map(t => t.key), tb = topicsOf(textOf(b)).filter(t => !isLarge(t)).map(t => t.key)
  if (ta.some(k => tb.includes(k))) return true
  const wa = words(a.quote ?? a.title), wb = words(b.quote ?? b.title)
  const common = [...wa].filter(w => wb.has(w)).length
  return common > 0 && common / Math.min(wa.size, wb.size) >= 0.6
}

/** "20 lessons" and "30 lessons" are not the same. */
const numbers = (r: Requirement) => (r.quote?.match(/\d[\d,.]*/g) ?? []).join(' ')

/** "Everything looks good, thanks!" asks for nothing. */
export const isThanks = (text: string) => /\b(?:thanks?|thank you|looks? (?:good|great|fine|perfect)|sounds good|great|perfect|awesome|approved?|all good|ok(?:ay)?|love it|well done|nice work|happy with)\b/i.test(text)
  && !/\b(?:add|change|make|need|want|also|but|instead|could|can|remove|replace|move|more|less|new|update|fix|would|should|please|chah?iye|karo)\b/i.test(text)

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
    if (isThanks(message.text)) return []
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
      if (now.status === 'missing') return make(r, 'new', 'This was still open in the agreed scope.', now)
      return normal(now.quote ?? now.description) === normal(r.quote) ? make(r, 'included', 'This matches what was agreed.', now) : make(r, 'modified', 'This differs from what was agreed.', now)
    }
    const same = live.find(a => a.category !== 'exclusion' && !isSingle(a.category) && share(a, r))
    if (same && numbers(same) && numbers(r) && numbers(same) !== numbers(r)) return make(r, 'modified', 'The number differs from what was agreed.', same)
    if (same) return make(r, 'included', 'This looks like something already agreed. Check that nothing extra is meant.', same)
    if (r.status === 'unclear' || r.needsReview) return make(r, 'needs_clarification', 'This wording can mean several things.')
    return make(r, 'new', 'This was not part of the agreed scope.')
  })
}
/** Suggested follow-up work. These are possibilities to discuss, never estimates. */
export const possibleWork = (r: Requirement) => topicsOf(textOf(r)).flatMap(t => t.nodes.map(x => x.label))
