import type { Message, Requirement } from '@briefready/shared'

export const evidenceHolds = (r: Requirement, messages: Message[]) => {
  if (r.quote === null || r.start === null || r.end === null || !r.messageId) return false
  const m = messages.find(x => x.id === r.messageId)
  return !!m && r.quote.length > 0 && m.text.slice(r.start, r.end) === r.quote
}

/** Second safety net behind the engine's own verifyEvidence. Never creates replacement evidence. */
export function guardEvidence(r: Requirement, messages: Message[]): Requirement {
  if (r.status === 'missing') return { ...r, quote: null, messageId: null, start: null, end: null }
  if (evidenceHolds(r, messages)) return r
  return { ...r, status: 'unclear', quote: null, messageId: null, start: null, end: null, needsReview: true }
}

/** Finds a quote again after the message text was edited. Only trusts it if it appears exactly once. */
export function relocate(r: Requirement, text: string): Requirement | null {
  if (!r.quote) return null
  const first = text.indexOf(r.quote)
  if (first < 0 || text.indexOf(r.quote, first + 1) >= 0) return null
  return { ...r, start: first, end: first + r.quote.length }
}
export function messageLabel(messageId: string | null, messages: Message[]) {
  if (messageId === '') return 'Agreed by both sides'
  const m = messages.find(x => x.id === messageId)
  if (!m) return ''
  if (m.kind === 'original') return 'Original request'
  const same = messages.filter(x => x.kind === m.kind).sort((a, b) => a.order - b.order)
  return `${m.kind === 'reply' ? 'Reply' : 'Change request'} #${same.indexOf(m) + 1}`
}
