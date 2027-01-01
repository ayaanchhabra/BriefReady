import type { Question } from '@briefready/shared'
import { normal } from './topics'
import type { Project } from './types'

/** The part of a logged answer that is not read again: the question, and the answer too when it is complete as it is (a choice, a date or a number). */
export const ourPart = (q: Pick<Question, 'text' | 'type' | 'options'>, answer: string) =>
  q.type === 'date' || q.type === 'number' || (q.type === 'yes_no' ? ['Yes', 'No'] : q.options ?? []).includes(answer) ? `${q.text}\n${answer}` : q.text

/** Finds "question, then answer" blocks in pasted text, such as the reply text that a check-in gives to the client. */
export function answersIn(text: string, questions: Question[]) {
  const answers: { q: Question; answer: string; part: string }[] = [], rest: string[] = []
  for (const part of text.replace(/\r\n?/g, '\n').split(/\n\s*\n/)) {
    const [first, ...lines] = part.trim().split('\n'), q = questions.find(x => normal(x.text) === normal(first)), answer = lines.join('\n').trim()
    if (q && answer) answers.push({ q, answer, part: part.trim() })
    else if (part.trim()) rest.push(part.trim())
  }
  return { answers, rest: rest.join('\n\n') }
}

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
