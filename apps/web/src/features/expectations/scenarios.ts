import { answerType, isYesNo } from '@briefready/nlp-engine';
import type { Project } from '../../store';
import { inConflict } from '../../store/logic/readiness';
import { textOf, topicsOf } from '../../store/logic/topics';

/** Options are suggestions to choose from. They are never client requirements until both sides approve one. */
export interface Scenario { id: string; requirementId: string; prompt: string; options: string[] }

/** What could happen with a feature the client asked for but did not explain. */
const FEATURE: Record<string, [string, string[]]> = {
  booking: ['A customer picks Friday at 5 PM. What should happen next?', ['Send a booking request for staff to approve', 'Book the slot at once and block double bookings']],
  payments: ['A customer pays online and the payment fails. What should happen?', ['Show a message and let them try again', 'Keep the order and let them pay later']],
  login: ['A person forgets their password. What should happen?', ['They reset it themselves by email', 'They contact you and you reset it']],
  contact_form: ['Someone sends the contact form. What happens next?', ['It arrives by email', 'It is saved in a list on the website']],
  shop: ['A product sells out. What should customers see?', ['It shows as sold out', 'They can still order and wait']],
  dashboard: ['Staff open the admin area. What can they do?', ['Only view information', 'Change text, photos and prices']],
};
/** Ranges for decisions that are normally a number or a date. */
const RANGE: Record<string, string[]> = {
  page_count: ['1 to 3 pages', '4 to 7 pages', '8 or more pages'],
  revision_limit: ['One round', 'Two rounds', 'Three rounds', 'No limit'],
  timeline: ['Within 1 year', '1 to 3 years', '3 to 5 years', 'More than 5 years'],
  phases: ['Everything at once', 'Two phases', 'Three or more phases'],
  concepts: ['One concept', 'Two concepts', 'Three concepts'],
  length: ['Up to 500 words', '500 to 1,000 words', 'More than 1,000 words'],
  duration: ['Under 30 seconds', '30 to 60 seconds', 'Over 1 minute'],
};
/** The question asks for an exact date, so the choices are exact dates too. */
const dates = () => [14, 30, 90].map(days => { const d = new Date(); d.setDate(d.getDate() + days); return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }); });
const MONTHS = ['Within 1 month', '1 to 3 months', '3 to 6 months', 'More than 6 months'];
/** Projects that normally take years. */
const LONG = new Set<string>(['urban_planning', 'infrastructure', 'construction', 'energy_water', 'manufacturing', 'healthcare', 'public_service']);
const RANK = { dealbreaker: 0, important: 1, later: 2 };

/** At most six scenarios, one for each open requirement, most important first. */
export function buildScenarios(p: Project, limit = 6): Scenario[] {
  const made = p.requirements.flatMap((r): (Scenario & { rank: number })[] => {
    if (r.category === 'exclusion' || p.overrides[r.id]?.basis === 'approved') return [];
    const base = { id: `s:${r.id}`, requirementId: r.id };
    const settled = r.status === 'confirmed' && !r.needsReview && !inConflict(r, p);
    const topic = r.category === 'feature' && r.quote ? topicsOf(textOf(r)).find(t => FEATURE[t.key]) : undefined;
    if (topic) return [{ ...base, prompt: FEATURE[topic.key][0], options: FEATURE[topic.key][1], rank: 0.5 }];
    if (settled || !r.clarificationQuestion) return [];
    const type = answerType(r.clarificationQuestion);
    const meanings = p.ambiguities.find(a => a.requirementId === r.id)?.interpretations;
    const small = !LONG.has(p.projectType);
    const options = (r.category === 'deadline' ? dates() : small && r.category === 'timeline' ? MONTHS : type?.options && r.category === 'phases' ? type.options : RANGE[r.category]) ?? type?.options ?? (type?.type === 'yes_no' || (r.quote && isYesNo(r.clarificationQuestion)) ? ['Yes', 'No'] : meanings);
    if (!options || options.length < 2) return [];
    return [{ ...base, prompt: r.quote && r.quote.length < 60 && !r.clarificationQuestion.includes(r.quote) ? `The request says “${r.quote}”. ${r.clarificationQuestion}` : r.clarificationQuestion, options, rank: RANK[r.priority] }];
  });
  const used = new Set<string>();
  return made.sort((a, b) => a.rank - b.rank).filter(s => !used.has(s.prompt) && used.add(s.prompt)).slice(0, limit).map(({ rank: _rank, ...s }) => s);
}
