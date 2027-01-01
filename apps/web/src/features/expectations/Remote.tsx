import { useCallback, useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { recall, remember } from '@/lib/remember';
import { createSession, remoteReady, submitClient, viewSession, type Session } from '../../lib/supabase/sessions';
import { answerText, compare, isComplete, summarise, OTHER, UNSURE, type Answer } from './match';
import type { Scenario } from './scenarios';
import type { OnCompared } from './Expectations';

type Answers = Record<string, Answer>;
const KEPT = 'briefready.remote';
const page = 'mx-auto max-w-2xl space-y-4 p-4 text-left text-slate-900';
const button = 'rounded-lg bg-strong px-4 py-2 font-semibold text-[#fff] disabled:opacity-40';
const box = 'rounded-lg border border-slate-300 p-4';
const linkFor = (token: string) => `${window.location.href.split('#')[0]}#${token}`;

export default function Remote({ scenarios, onCompared }: { scenarios: Scenario[]; onCompared?: OnCompared }) {
  const [token, setToken] = useState(window.location.hash.slice(1));
  const [session, setSession] = useState<Session<Scenario, Answers> | null>(null);
  const [answers, setAnswers] = useState<Answers>(() => recall<Answers>(KEPT, window.location.hash) ?? {});
  useEffect(() => { if (Object.keys(answers).length) remember(KEPT, window.location.hash, answers); }, [answers]);
  const [clientLink, setClientLink] = useState('');
  const [copied, setCopied] = useState('');
  const [note, setNote] = useState('');
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!token || !remoteReady) return;
    try {
      const found = await viewSession<Scenario, Answers>(token);
      setSession(found);
      setNote(found ? '' : 'This link is wrong or has expired.');
    } catch { setNote('Could not connect. Try again.'); }
  }, [token]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const update = () => { setToken(window.location.hash.slice(1)); setSession(null); setAnswers({}); setNote(''); };
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);

  async function send() {
    setBusy(true); setNote('');
    try {
      if (!token) {
        const made = await createSession(scenarios, answers);
        setClientLink(linkFor(made.client));
        window.location.hash = made.owner;
      } else {
        if (!(await submitClient(token, answers))) setNote('Answers were already sent, or the link expired.');
        await load();
      }
    } catch { setNote('Could not send. Try again.'); }
    setBusy(false);
  }

  if (!remoteReady) return <div className={page}>Online sessions are not set up. Use same-device mode instead.</div>;
  if (token && !session) return <div className={page}><p role="status">{note || 'Loading…'}</p><button className={button} onClick={() => void load()}>Try again</button></div>;

  if (session?.role === 'freelancer' && !session.client) return (
    <div className={page}>
      <h1 className="font-display text-3xl">Waiting for the client</h1>
      {clientLink
        ? <><p>Send this link to your client. It works for 7 days.</p><p className="break-all">{clientLink}</p>
          <div className="w-fit rounded-lg bg-[#fff] p-4"><QRCodeSVG value={clientLink} size={200} title="QR code for the client link" /></div>
          <p><button className={button} onClick={() => navigator.clipboard.writeText(clientLink).then(() => setCopied('Copied'), () => setCopied('Copy failed. Select the link instead.'))}>Copy client link</button> <span className="text-sm" role="status">{copied}</span></p></>
        : <p>Use the client link you already sent.</p>}
      <p>Save this page’s address to see the results later. Don’t share it: it shows your answers.</p>
      <button className={button} onClick={() => void load()}>Check for answers</button>
      <p role="status">{note}</p>
    </div>
  );

  if (session?.client && session.freelancer) {
    const results = session.scenarios.map(s => compare(session.freelancer![s.id], session.client![s.id]));
    const total = summarise(results);
    return (
      <div className={page}>
        <h1 className="font-display text-3xl">How your answers compare</h1>
        <p>Matching: {total.matching}. Conflicting: {total.conflicting}. Unresolved: {total.unresolved}.</p>
        {session.scenarios.map((s, i) => (
          <section key={s.id} className={box}>
            <h2 className="font-semibold">{s.prompt}</h2>
            <p>{session.role === 'freelancer' ? 'You' : 'Freelancer or project team'}: {answerText(session.freelancer![s.id])}</p>
            <p>Client: {answerText(session.client![s.id])}</p>
            <p className="font-semibold capitalize">{results[i]}</p>
          </section>
        ))}
        {session.role === 'freelancer' && onCompared && <>
          <button className={button} disabled={saved} onClick={() => { onCompared(session.scenarios.map(s => ({ requirementId: s.requirementId, freelancer: answerText(session.freelancer![s.id]), client: answerText(session.client![s.id]) }))); setSaved(true); }}>{saved ? 'Saved to your project' : 'Save these answers to my project'}</button>
          <p>Nothing is agreed yet. Confirm the final wording with your client, then log their reply on the Brief page.</p>
        </>}
      </div>
    );
  }

  const list = session?.scenarios ?? scenarios;
  const set = (id: string, a: Answer) => setAnswers(all => ({ ...all, [id]: a }));
  return (
    <div className={page}>
      <h1 className="font-display text-3xl">{token ? 'Your answers' : 'Answer first, then invite your client'}</h1>
      {list.map(s => (
        <fieldset key={s.id} className={box}>
          <legend className="float-left mb-2 w-full font-semibold">{s.prompt}</legend>
          {[...s.options, OTHER, UNSURE].map(o => (
            <label key={o} className="flex gap-2 py-1">
              <input type="radio" name={s.id} checked={answers[s.id]?.choice === o} onChange={() => set(s.id, { choice: o })} />{o}
            </label>
          ))}
          {answers[s.id]?.choice === OTHER && <input className="mt-2 w-full rounded border border-slate-400 bg-transparent p-2" aria-label="Your answer" maxLength={400} value={answers[s.id].other ?? ''} onChange={e => set(s.id, { choice: OTHER, other: e.target.value })} />}
        </fieldset>
      ))}
      <button className={button} disabled={busy || list.length === 0 || !list.every(s => isComplete(answers[s.id]))} onClick={() => void send()}>{busy ? 'Sending…' : 'Submit my answers'}</button>
      <p role="status">{note}</p>
    </div>
  );
}
