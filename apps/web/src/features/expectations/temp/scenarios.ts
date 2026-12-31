// TEMPORARY: template questions for the bakery sample. Options are suggestions, not client requirements.
export interface Scenario { id: string; requirementId: string; prompt: string; options: string[] }
export const scenarios: Scenario[] = [
  { id: 's1', requirementId: 'm1:deadline:asap', prompt: 'The request says “ASAP”. When should the website go live?', options: ['Within one week', 'Within one month'] },
  { id: 's2', requirementId: 'm1:design:modern', prompt: 'Which look does “modern” mean?', options: ['Clean and plain, lots of space', 'Bold colours and movement'] },
  { id: 's3', requirementId: 'website.content', prompt: 'Who writes the text on the website?', options: ['The client', 'The freelancer'] },
  { id: 's4', requirementId: 'm1:feature:contact-form', prompt: 'What happens after someone sends the contact form?', options: ['It arrives by email', 'It is saved in a list on the website'] },
];
