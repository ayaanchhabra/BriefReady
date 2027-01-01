import type { Question } from '@briefready/shared'
import { normal } from './topics'

const UNSURE = /^(?:(?:i |we )?(?:really )?(?:do not|don t|dont) (?:really )?know(?: yet)?|(?:i m |we re |i am |we are )?not (?:really )?sure(?: yet)?|unsure|no idea|idk|tbd|to be (?:decided|confirmed)|not decided(?: yet)?|pata nahin?|maybe)$/
/** "Unsure", "I don't know" and an empty answer all leave the question open. */
export const isUnsure = (s?: string) => !s?.trim() || UNSURE.test(normal(s))

const WORDS = /\b(?:one|two|three|four|five|six|seven|eight|nine|ten|ek|do|teen|char|paanch|unlimited)\b/i
const isoToday = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10) }
/** The earliest date a client can choose. */
export const firstDate = isoToday
export const smallest = (q: Pick<Question, 'text'>) => (/\brounds?\b|\brevisions?\b/i.test(q.text) ? 0 : 1)

/** Why an answer cannot be used, in words for the screen. Null when it is fine. */
export function answerProblem(q: Pick<Question, 'text' | 'type'>, answer: string): string | null {
  const a = answer.trim()
  if (q.type === 'number') {
    const n = Number(a)
    if (a && !Number.isNaN(n)) return Number.isInteger(n) && n >= smallest(q) && n <= 1e12 ? null : `Use a whole number of ${smallest(q)} or more.`
    return /\d/.test(a) && !/-\s?\d/.test(a) || WORDS.test(a) ? null : 'Use a number.'
  }
  if (q.type === 'date') {
    const iso = /^(\d{4,6})-(\d{2})-(\d{2})$/.exec(a)
    if (!iso) return /\d/.test(a) ? null : 'Choose a date.'
    const d = new Date(`${a}T00:00:00Z`)
    if (iso[1].length > 4 || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== a) return 'This date does not exist.'
    return a < isoToday() ? 'This date has already passed.' : null
  }
  return null
}
