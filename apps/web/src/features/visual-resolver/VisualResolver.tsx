import { useState } from 'react';
import { aspects, options, templates, type Aspect, type Choices } from './styles';

export interface Preference { aspect: Aspect; value: string }
const OWN = 'My own';
const control = 'rounded border border-slate-400 bg-transparent p-2';

export default function VisualResolver({ initial = [], onChange }: { initial?: Preference[]; onChange?: (approved: Preference[]) => void }) {
  const [choices, setChoices] = useState<Choices>(() => ({ ...templates.Minimalist, ...Object.fromEntries(initial.map(p => [p.aspect, options[p.aspect][p.value] === undefined ? OWN : p.value])) }));
  const [own, setOwn] = useState<Partial<Choices>>(() => Object.fromEntries(initial.map(p => [p.aspect, p.value])));
  const [approved, setApproved] = useState<Preference[]>(initial);
  const [rejected, setRejected] = useState(false);
  const [sure, setSure] = useState(false);
  const rejectAll = () => { setSure(false); setRejected(true); save([]); setChoices(Object.fromEntries(aspects.map(a => [a, OWN])) as Choices); };
  const [copied, setCopied] = useState('');

  const save = (next: Preference[]) => { setApproved(next); setCopied(''); onChange?.(next); };
  const unapprove = (a: Aspect) => { if (approved.some(p => p.aspect === a)) save(approved.filter(p => p.aspect !== a)); };
  const valueOf = (a: Aspect) => choices[a] === OWN ? own[a]?.trim() ?? '' : choices[a];
  // Looking at a template never changes what has already been approved.
  const look = (a: Aspect) => options[a][choices[a]] ?? options[a][templates.Minimalist[a]];
  const list = approved.map(p => `${p.aspect}: ${p.value}`).join('\n');

  return (
    <section className="mx-auto max-w-5xl space-y-4 p-4 text-left text-slate-900">
      <h2 className="font-display text-3xl">Choose the look</h2>
      <p>Try a style, change any part, then approve only the parts you like. Nothing is agreed until you approve it, together with your client.</p>
      <div className="flex flex-wrap gap-2">
        {Object.keys(templates).map(name => (
          <button key={name} className={control} onClick={() => { setChoices({ ...templates[name], ...Object.fromEntries(aspects.filter(a => approved.some(p => p.aspect === a)).map(a => [a, choices[a]])) }); setRejected(false); }}>{name}</button>
        ))}
        <button className={control} aria-pressed={rejected} onClick={() => (approved.length ? setSure(true) : rejectAll())}>None of these</button>
      </div>
      {sure && <div role="alert" className="flex flex-wrap items-center gap-2 rounded border border-slate-400 p-3"><p className="flex-1 basis-60">This removes {approved.length} approved {approved.length > 1 ? 'parts' : 'part'} of the look.</p><button className={control} onClick={rejectAll}>Remove them</button><button className={control} onClick={() => setSure(false)}>Keep them</button></div>}
      {rejected && <p role="status">All templates rejected. Describe what you want below.</p>}

      <div className={`rounded-lg border border-slate-400 ${look('colours')} ${look('typography')} ${look('spacing')} ${look('layout')}`} aria-label="Preview">
        <div>
          <h2 className="text-2xl font-bold">Your business name</h2>
          <p className="my-2">A short line about what you offer.</p>
          <button type="button" className={`border-2 border-current px-4 py-2 ${look('buttons')} ${look('animation')}`}>Sample button</button>
        </div>
        <div className={`mt-3 flex h-32 w-full max-w-xs items-center justify-center bg-current ${look('images')}`} role="img" aria-label="Image placeholder" />
      </div>
      <p className="text-sm">The preview is a sample. “My own” choices are not drawn.</p>

      {aspects.map(a => {
        const done = approved.some(p => p.aspect === a);
        return (
          <div key={a} className="flex flex-wrap items-center gap-2 border-b border-slate-300 pb-3">
            <label className="w-28 capitalize" htmlFor={`v-${a}`}>{a}</label>
            <select id={`v-${a}`} className={control} value={choices[a]} onChange={e => { setChoices({ ...choices, [a]: e.target.value }); unapprove(a); }}>
              {[...Object.keys(options[a]), OWN].map(o => <option key={o} className="text-black">{o}</option>)}
            </select>
            {choices[a] === OWN && <input className={control} aria-label={`Describe your ${a}`} placeholder="Describe it" maxLength={200} value={own[a] ?? ''} onChange={e => { setOwn({ ...own, [a]: e.target.value }); unapprove(a); }} />}
            <button className="rounded-lg bg-strong px-4 py-2 font-semibold text-[#fff] disabled:opacity-40" disabled={!done && !valueOf(a)}
              onClick={() => done ? unapprove(a) : save([...approved, { aspect: a, value: valueOf(a) }])}>
              {done ? 'Undo approval' : 'Approve'}
            </button>
          </div>
        );
      })}

      <section className="rounded-lg border-2 border-green-700 p-4">
        <h2 className="font-semibold">Approved preferences</h2>
        {approved.length === 0 ? <p>To be confirmed</p> : (
          <>
            <p className="my-2 whitespace-pre-wrap">{list}</p>
            <button className={control} onClick={() => navigator.clipboard.writeText(list).then(() => setCopied('Copied'), () => setCopied('Copy failed. Select the text instead.'))}>Copy</button>
            <span className="ml-3 text-sm" role="status">{copied}</span>
          </>
        )}
      </section>
    </section>
  );
}
