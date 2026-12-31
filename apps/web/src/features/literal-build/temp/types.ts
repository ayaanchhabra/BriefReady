// TEMPORARY: delete when Person A adds packages/shared, and import from there.
export type Status = 'confirmed' | 'unclear' | 'missing';
export interface Message { id: string; text: string }
export interface Requirement {
  id: string; title: string; category: string; status: Status; description: string;
  quote: string | null; messageId: string | null; start: number | null; end: number | null;
  clarificationQuestion: string | null;
}
