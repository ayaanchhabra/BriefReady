import type { Message, Requirement } from '@briefready/shared';

export type BlockKind = 'page' | 'form' | 'photos' | 'item' | 'left_out' | 'hole';
export interface Block { kind: BlockKind; req: Requirement }

/** Drawn as real only if it is confirmed AND the quote matches the client's text, or both sides approved it. */
function hasProof(r: Requirement, messages: Message[], approved: Set<string>) {
  if (approved.has(r.id)) return true;
  const m = messages.find(x => x.id === r.messageId);
  return !!m && r.quote !== null && r.start !== null && r.end !== null && m.text.slice(r.start, r.end) === r.quote;
}

export function buildModel(requirements: Requirement[], messages: Message[], approvedIds: string[] = []): Block[] {
  const approved = new Set(approvedIds);
  return requirements.map(req => {
    if (req.status !== 'confirmed' || req.needsReview || !hasProof(req, messages, approved)) return { kind: 'hole', req };
    const t = req.title.toLowerCase();
    if (req.category === 'exclusion') return { kind: 'left_out', req };
    if (req.category === 'page' && !req.id.endsWith('.page_names')) return { kind: 'page', req };
    if (/\bform\b/.test(t)) return { kind: 'form', req };
    if (/\b(photos?|images?|pictures?|footage)\b/.test(t)) return { kind: 'photos', req };
    return { kind: 'item', req };
  });
}

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
/** The first number in a quote, such as 4 in "4 blog articles". */
export function countIn(text: string | null | undefined): number | null {
  const digits = /\d+/.exec(text ?? '')?.[0];
  if (digits) return Number(digits);
  const word = WORDS.findIndex(w => new RegExp(`\\b${w}\\b`, 'i').test(text ?? ''));
  return word > 0 ? word : null;
}
