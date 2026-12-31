import type { Message, Requirement } from '@briefready/shared';

export type BlockKind = 'page' | 'form' | 'photos' | 'item' | 'hole';
export interface Block { kind: BlockKind; req: Requirement }

// A requirement is drawn as real only if it is confirmed AND its quote matches the client's text.
function hasProof(r: Requirement, messages: Message[]) {
  const m = messages.find(x => x.id === r.messageId);
  return !!m && r.quote !== null && r.start !== null && r.end !== null && m.text.slice(r.start, r.end) === r.quote;
}

export function buildModel(requirements: Requirement[], messages: Message[]): Block[] {
  return requirements.map(req => {
    if (req.status !== 'confirmed' || !hasProof(req, messages)) return { kind: 'hole', req };
    const t = req.title.toLowerCase();
    if (req.category === 'page') return { kind: 'page', req };
    if (t.includes('contact form')) return { kind: 'form', req };
    if (t.includes('photo')) return { kind: 'photos', req };
    return { kind: 'item', req };
  });
}
