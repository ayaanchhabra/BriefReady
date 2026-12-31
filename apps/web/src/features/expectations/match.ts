export type Match = 'matching' | 'conflicting' | 'awaiting' | 'unresolved';
export interface Answer { choice: string; other?: string }
export const OTHER = 'Something else';
export const UNSURE = 'Unsure';

export const isComplete = (a?: Answer) => !!a && (a.choice !== OTHER || !!a.other?.trim());
export const answerText = (a?: Answer) => !a ? 'No answer' : a.choice === OTHER ? `${OTHER}: ${a.other}` : a.choice;

export function compare(f?: Answer, c?: Answer): Match {
  if (!isComplete(f) || !isComplete(c)) return 'awaiting';
  if (f!.choice === UNSURE || c!.choice === UNSURE) return 'unresolved';
  if (f!.choice !== c!.choice) return 'conflicting';
  if (f!.choice !== OTHER) return 'matching';
  // Two typed answers: only identical wording matches. Different wording needs a person to judge.
  return f!.other!.trim().toLowerCase() === c!.other!.trim().toLowerCase() ? 'matching' : 'unresolved';
}

export function summarise(results: Match[]) {
  const count = (m: Match) => results.filter(r => r === m).length;
  const matching = count('matching'), conflicting = count('conflicting');
  const comparable = matching + conflicting;
  return {
    answered: results.length - count('awaiting'), matching, conflicting, unresolved: count('unresolved'),
    agreement: comparable ? Math.round((matching / comparable) * 100) : null,
  };
}
