import type { Project } from '../../store';
import { inConflict } from '../../store/logic/readiness';

/** Hypothetical only. Never use these as client evidence. */
export interface Dispute {
  key: string; requirementId: string; related: string | null; title: string; client: string; freelancer: string;
  cause: string; consequence: string; question: string; resolution: string;
}
type Template = Omit<Dispute, 'requirementId' | 'related' | 'key'>;
const t = (title: string, client: string, freelancer: string, cause: string, consequence: string, question: string, resolution: string): Template =>
  ({ title, client, freelancer, cause, consequence, question, resolution });

/** Shown when the requirement of this type is still open. */
const BY_CATEGORY: Record<string, Template> = {
  domain_hosting: t('Who pays for hosting', 'Why is my website offline?', 'The hosting bill was never part of my job.', 'Nobody agreed who handles hosting and the web address.', 'The site goes down and both sides blame each other.', 'Who buys and renews the hosting and web address?', 'Write down who pays and who renews.'),
  revision_limit: t('Endless changes', 'Can you change the colour again?', 'This is the eighth change. I expected two rounds.', 'No limit on rounds of changes.', 'Unpaid work and a late finish.', 'How many rounds of changes are included?', 'Agree a number, and how extra rounds are handled.'),
  maintenance: t('Updates after launch', 'Please update the prices on the site.', 'Updates after launch are separate work.', 'Support after launch was never discussed.', 'The site goes out of date, or work is unpaid.', 'Who updates the website after launch, and for how long?', 'Define what support is included.'),
  content_ownership: t('Missing text and photos', 'Where is all the content?', 'I was waiting for you to send it.', 'Nobody agreed who provides the content.', 'Empty pages and a delayed launch.', 'Who provides the text and photos, and by when?', 'Name who provides it and a date.'),
  footage: t('Missing footage', 'Why is the edit not ready?', 'You have not sent all the clips.', 'Nobody agreed who provides the footage, or when.', 'The delivery date moves.', 'Who provides the footage, and by when?', 'Agree a date for all the clips.'),
  source: t('Who owns the files', 'Send me the editable files.', 'Only the finished files were included.', 'Handover of the editable files was not agreed.', 'The client cannot make changes with someone else.', 'Which files are handed over, and who owns them?', 'List the handover files in the agreement.'),
  deadline: t('When it was due', 'I needed it last week.', 'We never agreed an exact date.', 'There is no exact delivery date.', 'A missed event and lost trust.', 'What exact date do you need it by?', 'Fix a date, and list what the client must send first.'),
  page_count: t('One more page', 'You forgot the gallery page.', 'It was not in the plan.', 'The number of pages was never agreed.', 'More work for the same price.', 'How many pages are included?', 'List every page by name.'),
  design: t('Not what I imagined', 'This does not look right to me.', 'You did not say what style you wanted.', 'The style was described with a word, not an example.', 'The design is done again.', 'Can you share two designs you like?', 'Approve the look before building.'),
  budget: t('The price', 'That is far more than I expected.', 'You never told me your budget.', 'No amount was agreed.', 'The project stops, or the work is not paid.', 'What is the most you want to spend?', 'Agree the price and what it includes.'),
  acceptance: t('Is it finished?', 'It is not finished yet.', 'Everything you asked for is done.', 'Nobody agreed how to check the work.', 'The final payment is late.', 'How will you check that the work is finished?', 'Write a short list of checks.'),
};
/** Shown unless the client's messages already talk about it. */
const GENERAL: [string, RegExp, Template][] = [
  ['refunds', /\b(refund|cancel)/i, t('Cancelled project', 'I am cancelling. Refund me.', 'I have already done half the work.', 'No cancellation or refund terms.', 'A payment fight.', 'What is refunded if the project is cancelled?', 'Agree stage payments and refund terms.')],
  ['hidden', /(?!)/, t('Features assumed', 'Where is the part we talked about?', 'You never asked for it in writing.', 'Something expected was never listed.', 'A large change late in the project.', 'Is there anything else you expect that is not on this list?', 'List what is included and what is left out.')],
];

export function buildDisputes(p: Project): Dispute[] {
  const said = p.messages.map(m => m.text).join('\n');
  const seen = new Set<string>();
  const open = p.requirements.flatMap((r): Dispute[] => {
    const template = BY_CATEGORY[r.category];
    if (!template || seen.has(r.category) || (r.status === 'confirmed' && !r.needsReview && !inConflict(r, p))) return [];
    seen.add(r.category);
    return [{ ...template, key: r.category, requirementId: r.id, related: r.quote ? `${r.title}: “${r.quote}”` : `${r.title}: To be confirmed` }];
  });
  return [...open, ...GENERAL.filter(([, pattern]) => !pattern.test(said)).map(([key, , template]) => ({ ...template, key, requirementId: '', related: null }))];
}
