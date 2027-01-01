import { useState } from 'react';
import type { Dispute } from './templates';

interface Props { worker: string; disputes: Dispute[]; isAdded: (question: string) => boolean; onAddQuestion: (requirementId: string, question: string) => void }

export default function Disputes({ worker, disputes, isAdded, onAddQuestion }: Props) {
  const [copied, setCopied] = useState('');
  const list = disputes.filter(d => isAdded(d.question)).map(d => d.question).join('\n');

  function add(d: Dispute) {
    setCopied('');
    onAddQuestion(d.requirementId, d.question);
  }
  const copy = () => navigator.clipboard.writeText(list).then(() => setCopied('Copied'), () => setCopied('Copy failed. Select the text instead.'));

  return (
    <main className="mx-auto max-w-2xl space-y-4 p-4 text-left text-slate-900">
      <h1 className="font-display text-3xl">Possible future disputes</h1>
      <p>These conversations are made-up examples. Your client did not say them.</p>
      {disputes.length === 0 && <p>No likely disputes to show.</p>}
      {disputes.map(d => (
        <details key={d.key} className="rounded-lg border border-slate-300 p-4">
          <summary className="cursor-pointer font-semibold">{d.title}</summary>
          <div className="mt-3 space-y-2">
            <p className="text-sm font-semibold text-amber-700">Hypothetical example</p>
            <p className="mr-8 rounded-lg bg-slate-100 p-3">Client: {d.client}</p>
            <p className="ml-8 rounded-lg bg-accent/15 p-3">{worker}: {d.freelancer}</p>
            {d.related && <p><strong>Related point:</strong> {d.related}</p>}
            <p><strong>Why it happens:</strong> {d.cause}</p>
            <p><strong>What could follow:</strong> {d.consequence}</p>
            <p><strong>Ask now:</strong> {d.question}</p>
            <p><strong>How to settle it:</strong> {d.resolution}</p>
            <button className="rounded-lg bg-strong px-4 py-2 font-semibold text-[#fff] disabled:opacity-40" disabled={isAdded(d.question)} onClick={() => add(d)}>
              {isAdded(d.question) ? 'On your question list' : 'Add to clarification questions'}
            </button>
          </div>
        </details>
      ))}
      {list && (
        <section className="rounded-lg border-2 border-accent p-4">
          <h2 className="font-semibold">On your question list</h2>
          <p className="my-2 whitespace-pre-wrap">{list}</p>
          <button className="rounded-lg border border-accent px-4 py-2 font-semibold" onClick={copy}>Copy questions</button>
          <span className="ml-3 text-sm" role="status">{copied}</span>
        </section>
      )}
    </main>
  );
}
