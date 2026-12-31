// TEMPORARY bakery questions. Replace with open questions from the store.
import type { Question } from '../link';
export const questions: Question[] = [
  { id: 'deadline', text: 'What exact date do you need the website by?', type: 'date' },
  { id: 'design', text: 'What does “modern” mean to you?', type: 'single', options: ['Clean and plain', 'Bold and colourful'] },
  { id: 'text', text: 'Who will write the text?', type: 'single', options: ['I will', 'The freelancer'] },
  { id: 'pages', text: 'How many pages do you need in total?', type: 'number' },
  { id: 'fields', text: 'Which details should the contact form ask for?', type: 'text' },
];
