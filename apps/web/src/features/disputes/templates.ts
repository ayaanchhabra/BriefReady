import { readable } from "@briefready/nlp-engine";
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
  timeline: t('The dates', 'Why is this not ready yet?', 'We never agreed an exact date for this.', 'The dates were not clear enough.', 'Lost trust, and money planned for the wrong time.', 'Which dates are fixed, and when must everything be ready?', 'Write down the finish date and a date for each part.'),
  phases: t('What comes first', 'We expected the whole thing to open together.', 'We planned to finish one part at a time.', 'The phases were never agreed.', 'The first part is late or is the wrong one.', 'Which part should be ready first?', 'List the phases, and what is ready at the end of each.'),
  approvals: t('The missing permit', 'Why did the work stop?', 'The permit was your job.', 'Nobody agreed who gets the permits.', 'Work stops, and workers and machines still cost money.', 'Who applies for each permit, and by when?', 'Make a list of permits with one name and one date for each.'),
  land: t('The land is not ready', 'Why have you not started?', 'We cannot work on the land yet.', 'The state of the land was never checked.', 'The start moves, and prices may rise.', 'Is the land free, and are its papers complete?', 'Check the papers and visit the land before fixing a start date.'),
  funding: t('Waiting for the money', 'The next payment is not approved yet.', 'We have already ordered the materials.', 'Work began before the money was approved.', 'The work stops halfway.', 'Which part of the money is approved today?', 'Start a phase only when its money is approved.'),
  data: t('The old data', 'Half of our records are wrong.', 'They were already wrong in the old files.', 'Nobody agreed who cleans the data.', 'People stop trusting the new system.', 'Who checks and cleans the data before it is used?', 'Agree who checks it, and test with a small part first.'),
  integrations: t('It does not connect', 'It should send the numbers to our other system.', 'That connection was not on the list.', 'The connected systems were never listed.', 'People type the same data twice.', 'Which systems must be connected on the first day?', 'List each system, and what is sent in which direction.'),
  measure: t('Did it work?', 'We do not see any result.', 'Everything we planned was done.', 'No number was agreed for success.', 'The last payment is late.', 'Which number must change, and by how much?', 'Agree one or two numbers, and how they are measured.'),
  approver: t('Too many bosses', 'My director wants something else.', 'Your manager already approved this.', 'Nobody agreed who decides.', 'Finished work is done again.', 'Who gives the final yes?', 'Name one person who decides, and one for when that person is away.'),
  acceptance: t('Is it finished?', 'It is not finished yet.', 'Everything you asked for is done.', 'Nobody agreed how to check the work.', 'The final payment is late.', 'How will you check that the work is finished?', 'Write a short list of checks.'),
};
/** Shown unless the client's messages already talk about it. */
const GENERAL: [string, RegExp, Template][] = [
  ['refunds', /\b(refund|cancel)/i, t('Cancelled project', 'I am cancelling. Refund me.', 'I have already done half the work.', 'No cancellation or refund terms.', 'A payment fight.', 'What is refunded if the project is cancelled?', 'Agree stage payments and refund terms.')],
  ['hidden', /(?!)/, t('Features assumed', 'Where is the part we talked about?', 'You never asked for it in writing.', 'Something expected was never listed.', 'A large change late in the project.', 'Is there anything else you expect that is not on this list?', 'List what is included and what is left out.')],
];

export function buildDisputes(p: Project): Dispute[] {
  const said = p.messages.map(readable).join('\n');
  const seen = new Set<string>();
  const open = p.requirements.flatMap((r): Dispute[] => {
    const template = BY_CATEGORY[r.category];
    if (!template || seen.has(r.category) || (r.status === 'confirmed' && !r.needsReview && !inConflict(r, p))) return [];
    seen.add(r.category);
    return [{ ...template, key: r.category, requirementId: r.id, related: r.quote ? `${r.title}: “${r.quote}”` : `${r.title}: To be confirmed` }];
  });
  return [...open, ...GENERAL.filter(([, pattern]) => !pattern.test(said)).map(([key, , template]) => ({ ...template, key, requirementId: '', related: null }))];
}
