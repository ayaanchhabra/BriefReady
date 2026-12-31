// TEMPORARY template disputes. Hypothetical only: never use these as client evidence.
export interface Dispute {
  requirementId: string; title: string; client: string; freelancer: string;
  cause: string; consequence: string; question: string; resolution: string;
}
const d = (requirementId: string, title: string, client: string, freelancer: string, cause: string, consequence: string, question: string, resolution: string): Dispute =>
  ({ requirementId, title, client, freelancer, cause, consequence, question, resolution });

export const disputes: Dispute[] = [
  d('website.hosting', 'Who pays for hosting', 'Why is my website offline?', 'The hosting bill was never part of my job.', 'Nobody agreed who handles hosting and the web address.', 'The site goes down and both sides blame each other.', 'Who buys and renews the hosting and web address?', 'Write down who pays and who renews.'),
  d('revisions', 'Endless changes', 'Can you change the colours again?', 'This is the eighth change. I expected two rounds.', 'No limit on rounds of changes.', 'Unpaid work and a late launch.', 'How many rounds of changes are included?', 'Agree a number and how extra rounds are handled.'),
  d('maintenance', 'Updates after launch', 'Please update the menu prices.', 'Updates after launch are separate work.', 'Maintenance was never discussed.', 'The menu goes out of date or work is unpaid.', 'Who updates the website after launch, and for how long?', 'Define what support is included.'),
  d('website.content', 'Missing text', 'Where is all the writing?', 'I was waiting for you to send it.', 'Nobody agreed who writes the text.', 'Empty pages and a delayed launch.', 'Who provides the text?', 'Name the writer and a date for the text.'),
  d('source', 'Who owns the files', 'Send me all the working files.', 'Only the finished website was included.', 'File ownership and handover were not agreed.', 'The client cannot move to someone else.', 'Which files are handed over, and who owns them?', 'List the handover files in the agreement.'),
  d('refunds', 'Cancelled project', 'I am cancelling. Refund me.', 'I have already done half the work.', 'No cancellation or refund terms.', 'A payment fight.', 'What is refunded if the project is cancelled?', 'Agree stage payments and refund terms.'),
  d('m1:deadline:asap', 'What ASAP meant', 'I needed it last week.', 'You said ASAP, not a date.', '“ASAP” is not a date.', 'A missed event and lost trust.', 'What exact date do you need it by?', 'Fix a date and list what the client must send first.'),
  d('hidden', 'Features assumed', 'Where can people order online?', 'You never asked for online ordering.', 'Expected features were never listed.', 'A large change late in the project.', 'Is anything else needed, such as ordering or booking?', 'List what is included and what is left out.'),
];
