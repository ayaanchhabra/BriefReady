import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { encode, readHash, type Question, type Reply } from './link';

const page = 'mx-auto max-w-xl space-y-4 p-4 text-left text-slate-900';
const button = 'rounded-lg bg-strong px-4 py-2 font-semibold text-[#fff] disabled:opacity-40';
const field = 'mt-2 w-full rounded border border-slate-400 bg-transparent p-2';
const OTHER = 'Something else';

const makeLink = (key: 'q' | 'a', data: unknown) => `${window.location.href.split('#')[0]}#${key}=${encode(data)}`;
const asText = (replies: Reply[]) => replies.map(r => `${r.question}\n${r.answer}`).join('\n\n');

function Copy({ label, value }: { label: string; value: string }) {
  const [state, setState] = useState('');
  const copy = () => navigator.clipboard.writeText(value).then(() => setState('Copied'), () => setState('Copy failed. Select the text instead.'));
  return <span><button className={button} onClick={copy}>{label}</button> <span className="text-sm" role="status">{state}</span></span>;
}

function ClientForm({ questions }: { questions: Question[] }) {
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [sent, setSent] = useState<Reply[] | null>(null);

  const answerFor = (q: Question) => {
    const p = picked[q.id];
    if (p === 'Unsure') return p;
    if (p === OTHER) return typed[q.id]?.trim() ? `${OTHER}: ${typed[q.id].trim()}` : '';
    const isChoice = q.type === 'single' || q.type === 'dropdown' || q.type === 'yes_no';
    return isChoice ? p ?? '' : typed[q.id]?.trim() ?? '';
  };

  if (sent) {
    const link = makeLink('a', sent);
    return (
      <main className={page}>
        <h1 className="font-display text-3xl">Now send your answers back</h1>
        <p>They are not sent automatically. Copy one of these and send it to the person who asked.</p>
        <p className="whitespace-pre-wrap rounded border border-slate-400 p-3">{asText(sent)}</p>
        <Copy label="Copy reply text" value={asText(sent)} />
        <Copy label="Copy return link" value={link} />
        <p className="max-h-24 overflow-y-auto break-all rounded-lg border border-slate-300 p-3 text-sm">{link}</p>
      </main>
    );
  }

  const inputType = { date: 'date', number: 'number' } as Record<string, string>;
  return (
    <main className={page}>
      <h1 className="font-display text-3xl">A few questions about your project</h1>
      {questions.map(q => {
        const choices = q.type === 'yes_no' ? ['Yes', 'No'] : q.options;
        const isChoice = q.type === 'single' || q.type === 'dropdown' || q.type === 'yes_no';
        const pick = (v: string) => setPicked(a => ({ ...a, [q.id]: v }));
        const type = (v: string) => setTyped(a => ({ ...a, [q.id]: v }));
        return (
          <fieldset key={q.id} className="rounded-lg border border-slate-300 p-4">
            <legend className="float-left mb-2 w-full font-semibold">{q.text}</legend>
            {q.type === 'dropdown' ? (
              <select className={field} aria-label={q.text} value={picked[q.id] ?? ''} onChange={e => pick(e.target.value)}>
                <option value="">Choose one</option>
                {[...(choices ?? []), OTHER, 'Unsure'].map(o => <option key={o}>{o}</option>)}
              </select>
            ) : [...(isChoice ? [...(choices ?? []), OTHER] : []), 'Unsure'].map(o => (
              <label key={o} className="flex gap-2 py-1">
                <input type={isChoice ? 'radio' : 'checkbox'} name={q.id} checked={picked[q.id] === o} onChange={e => pick(e.target.checked ? o : '')} />
                {o}
              </label>
            ))}
            {(picked[q.id] === OTHER || (!isChoice && picked[q.id] !== 'Unsure')) && (
              <input className={field} aria-label={`Your answer: ${q.text}`} type={inputType[q.type] ?? 'text'} maxLength={400} value={typed[q.id] ?? ''} onChange={e => type(e.target.value)} />
            )}
          </fieldset>
        );
      })}
      <button className={button} disabled={!questions.every(answerFor)}
        onClick={() => { window.scrollTo(0, 0); setSent(questions.map(q => ({ id: q.id, question: q.text, answer: answerFor(q) }))); }}>
        Submit answers
      </button>
    </main>
  );
}

interface Props { questions: Question[]; matches: (replies: Reply[]) => number; onImport: (replies: Reply[]) => void }

export default function Checkin({ questions, matches, onImport }: Props) {
  const [hash, setHash] = useState(window.location.hash);
  const [imported, setImported] = useState(false);
  const [pasted, setPasted] = useState('');
  useEffect(() => {
    const update = () => { setHash(window.location.hash); setImported(false); };
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);
  const data = readHash(hash);

  if (data.kind === 'bad') return <main className={page}>This link is damaged or incomplete. Ask for a new one.</main>;
  if (data.kind === 'ask') return <ClientForm key={hash} questions={data.questions} />;
  if (data.kind === 'reply') return (
    <main className={page}>
      <h1 className="font-display text-3xl">Client’s answers</h1>
      <p>Check these with your client. A link can be edited by anyone who has it.</p>
      <p className="whitespace-pre-wrap">{asText(data.replies)}</p>
      <Copy label="Copy answers" value={asText(data.replies)} />
      {imported || matches(data.replies) > 0
        ? <button className={button} disabled={imported} onClick={() => { onImport(data.replies); setImported(true); }}>{imported ? 'Imported' : 'Import into project'}</button>
        : <p role="status">Nothing to import. These answers were already imported, are all “Unsure”, or belong to a project that is not saved in this browser.</p>}
    </main>
  );

  if (questions.length === 0) return <main className={page}>No unanswered questions to send.</main>;
  // Only these four values go into the link. No private notes or freelancer answers.
  const link = makeLink('q', questions.map(({ id, text, type, options }) => ({ id, text, type, options })));
  return (
    <main className={page}>
      <h1 className="font-display text-3xl">Client check-in</h1>
      <p>Anyone with this link can read the questions. It is not encrypted, has no sign-in and does not expire.</p>
      {link.length <= 1800 ? <div className="w-fit rounded-lg bg-[#fff] p-4"><QRCodeSVG value={link} size={256} /></div> : <p>Too many questions for a QR code. Send the link instead.</p>}
      <p className="max-h-24 overflow-y-auto break-all rounded-lg border border-slate-300 p-3 text-sm">{link}</p>
      <p><Copy label="Copy link" value={link} /></p>
      <label className="block">Got a return link back? Paste it here.
        <input className={field} value={pasted} onChange={e => setPasted(e.target.value)} />
      </label>
      <button className={button} disabled={!pasted.includes('#a=')} onClick={() => { window.location.hash = pasted.slice(pasted.indexOf('#a=')).trim(); }}>Open answers</button>
    </main>
  );
}
