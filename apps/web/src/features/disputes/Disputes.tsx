import { useState } from 'react';
import type { Dispute } from './temp/disputes';

interface Props { disputes: Dispute[]; onAddQuestion?: (requirementId: string, question: string) => void }

export default function Disputes({ disputes, onAddQuestion }: Props) {
  const [added, setAdded] = useState<string[]>([]);
  const [copied, setCopied] = useState('');
  const list = disputes.filter(d => added.includes(d.requirementId)).map(d => d.question).join('\n');

  function add(d: Dispute) {
    setAdded(a => [...a, d.requirementId]);
    setCopied('');
    onAddQuestion?.(d.requirementId, d.question);
  }
  const copy = () => navigator.clipboard.writeText(list).then(() => setCopied('Copied'), () => setCopied('Copy failed. Select the text instead.'));

  return (
    <main className="mx-auto max-w-2xl space-y-4 p-4 text-left text-slate-900 dark:text-slate-100">
      <h1 className="text-3xl font-bold">Possible future disputes</h1>
      <p>These conversations are made-up examples. Your client did not say them.</p>
      {disputes.length === 0 && <p>No likely disputes to show.</p>}
      {disputes.map(d => (
        <details key={d.requirementId} className="rounded-lg border border-slate-300 p-4 dark:border-slate-600">
          <summary className="cursor-pointer font-semibold">{d.title}</summary>
          <div className="mt-3 space-y-2">
            <p className="text-sm font-semibold text-amber-700 dark:text-amber-400">Hypothetical example</p>
            <p className="mr-8 rounded-lg bg-slate-100 p-3 dark:bg-slate-800">Client: {d.client}</p>
            <p className="ml-8 rounded-lg bg-blue-100 p-3 dark:bg-blue-950">Freelancer: {d.freelancer}</p>
            <p><strong>Why it happens:</strong> {d.cause}</p>
            <p><strong>What could follow:</strong> {d.consequence}</p>
            <p><strong>Ask now:</strong> {d.question}</p>
            <p><strong>How to settle it:</strong> {d.resolution}</p>
            <button className="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white disabled:opacity-40" disabled={added.includes(d.requirementId)} onClick={() => add(d)}>
              {added.includes(d.requirementId) ? 'Added' : 'Add to clarification questions'}
            </button>
          </div>
        </details>
      ))}
      {list && (
        <section className="rounded-lg border-2 border-blue-700 p-4">
          <h2 className="font-semibold">Questions you added</h2>
          <p className="my-2 whitespace-pre-wrap">{list}</p>
          <button className="rounded-lg border border-blue-700 px-4 py-2 font-semibold" onClick={copy}>Copy questions</button>
          <span className="ml-3 text-sm" role="status">{copied}</span>
        </section>
      )}
    </main>
  );
}
