// TEMPORARY sample data: replace with Person A's fixtures/bakery.json.
import type { Message, Requirement, Status } from './types';

const text = "Need a modern website for my bakery. It should have a menu page and a contact form. I'll send the photos. Need it ASAP.";
export const messages: Message[] = [{ id: 'm1', text }];

function req(id: string, title: string, category: string, status: Status, description: string, quote: string | null, question: string | null): Requirement {
  const start = quote ? text.indexOf(quote) : -1;
  return { id, title, category, status, description, quote, clarificationQuestion: question,
    messageId: quote ? 'm1' : null, start: quote ? start : null, end: quote ? start + quote.length : null };
}

export const requirements: Requirement[] = [
  req('menu', 'Menu page', 'page', 'confirmed', 'The website has a menu page.', 'menu page', null),
  req('form', 'Contact form', 'feature', 'confirmed', 'The website has a contact form.', 'contact form', null),
  req('photos', 'Photos from the client', 'content', 'confirmed', 'The client will send the photos.', "I'll send the photos", null),
  req('design', 'Visual design', 'design', 'unclear', '"Modern" can mean many different styles.', 'modern', 'What does modern mean to you?'),
  req('deadline', 'Launch date', 'deadline', 'unclear', '"ASAP" is not a date.', 'ASAP', 'What exact date do you need it by?'),
  req('text', 'Page text', 'content', 'missing', 'Nobody has said who writes the text.', null, 'Who provides the text?'),
  req('fields', 'Form fields', 'feature', 'missing', 'The form has no listed fields.', null, 'Which fields should the contact form have?'),
  req('pages', 'Total page count', 'page', 'missing', 'Only a menu page was mentioned.', null, 'How many pages do you need in total?'),
];
