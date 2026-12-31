import { useState } from 'react';
import { buildModel, type Block } from './buildModel';
import type { Message, Requirement } from '@briefready/shared';

const hatch = { backgroundImage: 'repeating-linear-gradient(45deg, transparent 0 8px, rgba(217,119,6,.14) 8px 16px)' };

function Drawing({ block }: { block: Block }) {
  const { kind, req } = block;
  if (kind === 'hole') return (
    <>
      <strong className="block">{req.title}: to be confirmed</strong>
      <span className="text-sm">{req.clarificationQuestion}</span>
    </>
  );
  return (
    <>
      <strong className="block">{req.title}</strong>
      {kind === 'form' && <span className="mt-2 block rounded border border-dashed border-slate-400 p-3 text-sm">Fields to be confirmed</span>}
      {kind === 'photos' && <span className="mt-2 flex h-24 items-center justify-center rounded bg-slate-200 text-sm dark:bg-slate-700">Space for client’s photos</span>}
      {kind === 'page' && <span className="mt-2 block text-sm">Page content to be confirmed</span>}
    </>
  );
}

export default function LiteralBuild({ requirements, messages }: { requirements: Requirement[]; messages: Message[] }) {
  const blocks = buildModel(requirements, messages);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = requirements.find(r => r.id === selectedId);
  const source = messages.find(m => m.id === selected?.messageId);

  const card = (b: Block) => (
    <button key={b.req.id} onClick={() => setSelectedId(b.req.id)} aria-pressed={selectedId === b.req.id}
      style={b.kind === 'hole' ? hatch : undefined}
      className={`w-full rounded-lg border-2 p-4 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600 ${b.kind === 'hole' ? 'border-dashed border-amber-600' : 'border-green-700'} ${selectedId === b.req.id ? 'ring-4 ring-blue-500' : ''}`}>
      <Drawing block={b} />
    </button>
  );

  return (
    <main className="mx-auto max-w-5xl p-4 text-left text-slate-900 dark:text-slate-100">
      <h1 className="text-3xl font-bold">Literal Build</h1>
      <p className="mb-6">What you’d get if we built only what was said. Select any part to see why.</p>
      {requirements.length === 0 && <p>Nothing to show yet. Analyse a client request first.</p>}
      <div className="grid gap-6 md:grid-cols-[2fr_1fr]">
        <div className="space-y-6">
          <section className="space-y-3">
            <h2 className="font-semibold">Clearly asked for</h2>
            {blocks.filter(b => b.kind !== 'hole').map(card)}
          </section>
          <section className="space-y-3">
            <h2 className="font-semibold">Holes to fill</h2>
            {blocks.filter(b => b.kind === 'hole').map(card)}
          </section>
        </div>
        <aside className="h-fit rounded-lg border border-slate-300 p-4 dark:border-slate-600 md:sticky md:top-4" aria-live="polite">
          {!selected ? <p>Select a part to see the client’s words.</p> : (
            <>
              <h2 className="text-lg font-semibold">{selected.title}</h2>
              <p className="text-sm capitalize">Status: {selected.status}</p>
              <p className="my-3">{selected.description}</p>
              {source && selected.start !== null && selected.end !== null ? (
                <blockquote className="whitespace-pre-wrap rounded bg-slate-100 p-3 text-sm dark:bg-slate-800">
                  {source.text.slice(0, selected.start)}
                  <mark>{source.text.slice(selected.start, selected.end)}</mark>
                  {source.text.slice(selected.end)}
                </blockquote>
              ) : <p className="text-sm">The client didn’t mention this.</p>}
              {selected.clarificationQuestion && <p className="mt-3"><strong>Ask:</strong> {selected.clarificationQuestion}</p>}
            </>
          )}
        </aside>
      </div>
    </main>
  );
}
