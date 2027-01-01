import type { Question } from '@briefready/shared'
import type { Project } from './types'

/** The part of a logged answer that we wrote: the question, and the answer too when it is one of the choices we offered. */
export const ourPart = (q: Pick<Question, 'text' | 'type' | 'options'>, answer: string) =>
  (q.type === 'yes_no' ? ['Yes', 'No'] : q.options ?? []).includes(answer) ? `${q.text}\n${answer}` : q.text

/** Projects that were saved before messages remembered which words are ours. */
export function withOurWords(p: Project): Project {
  const messages = p.messages.map(m => {
    if (m.kind !== 'reply' || m.ours) return m
    const ours = m.text.split('\n\n').flatMap(part => {
      const q = p.questions.find(x => part.startsWith(`${x.text}\n`))
      return q ? [ourPart(q, part.slice(q.text.length + 1))] : []
    })
    return ours.length ? { ...m, ours } : m
  })
  return { ...p, messages }
}
