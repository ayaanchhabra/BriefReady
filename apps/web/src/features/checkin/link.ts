// Links are only encoded, NOT encrypted. Put nothing private in them.
export type QType = 'single' | 'yes_no' | 'date' | 'number' | 'dropdown' | 'text';
export interface Question { id: string; text: string; type: QType; options?: string[] }
export interface Reply { id: string; question: string; answer: string }

export function encode(data: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(data));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// Anyone can edit a link, so check the shape before using it.
function decode(value: string): unknown[] | null {
  try {
    const raw = atob(value.replace(/-/g, '+').replace(/_/g, '/'));
    const data: unknown = JSON.parse(new TextDecoder().decode(Uint8Array.from(raw, c => c.charCodeAt(0))));
    return Array.isArray(data) && data.length <= 30 ? data : null;
  } catch { return null; }
}
const isText = (v: unknown) => typeof v === 'string' && v.length <= 500;
const types = ['single', 'yes_no', 'date', 'number', 'dropdown', 'text'];

export function readHash(hash: string): { kind: 'none' | 'bad' } | { kind: 'ask'; questions: Question[] } | { kind: 'reply'; replies: Reply[] } {
  const match = /^#(q|a)=(.+)$/.exec(hash);
  if (!match) return { kind: 'none' };
  const list = decode(match[2]) as Record<string, unknown>[] | null;
  if (!list) return { kind: 'bad' };
  if (match[1] === 'q') {
    const ok = list.every(q => q && isText(q.id) && isText(q.text) && types.includes(q.type as string) &&
      (q.options === undefined || (Array.isArray(q.options) && q.options.every(isText))));
    return ok ? { kind: 'ask', questions: list as unknown as Question[] } : { kind: 'bad' };
  }
  const ok = list.every(r => r && isText(r.id) && isText(r.question) && isText(r.answer));
  return ok ? { kind: 'reply', replies: list as unknown as Reply[] } : { kind: 'bad' };
}
