import { useEffect, useState } from 'react';
import { answerText, compare, isComplete, summarise, OTHER, UNSURE, type Answer } from './match';
import type { Scenario } from './scenarios';

type Who = 'freelancer' | 'client';
export interface Approved { requirementId: string; finalWording: string; freelancerAnswer: string; clientAnswer: string }
/** Both sides' answers in words, by requirement. Called once, when they are revealed. */
export type OnCompared = (answers: { requirementId: string; freelancer: string; client: string }[]) => void
/** Where the two people are, so that they can leave and come back. */
export interface Progress { step: Who | 'handoff' | 'reveal'; answers: Record<Who, Record<string, Answer>>; agreed: Record<string, Agreed> }
interface Agreed { wording: string; freelancer: boolean; client: boolean }
interface Props { worker: string; scenarios: Scenario[]; saved?: Progress; onProgress?: (p: Progress) => void; onAgain?: () => void; onCompared?: OnCompared; onApproved?: (decision: Approved) => void }

const button = 'rounded-lg bg-strong px-4 py-2 font-semibold text-[#fff] disabled:opacity-40';
const box = 'rounded-lg border border-slate-300 p-4';
const field = 'mt-2 w-full rounded border border-slate-400 bg-transparent p-2';

function Result({ worker, scenario, f, c, saved, onChange, onApproved }: { worker: string; scenario: Scenario; f?: Answer; c?: Answer; saved?: Agreed; onChange: (a: Agreed) => void; onApproved?: Props['onApproved'] }) {
  const match = compare(f, c);
  const [wording, setWording] = useState(saved?.wording ?? (match === 'matching' ? answerText(f) : ''));
  const [ok, setOk] = useState({ freelancer: saved?.freelancer ?? false, client: saved?.client ?? false });
  const done = ok.freelancer && ok.client;

  function approve(who: Who) {
    const next = { ...ok, [who]: true };
    setOk(next);
    onChange({ wording, ...next });
    if (next.freelancer && next.client) onApproved?.({ requirementId: scenario.requirementId, finalWording: wording.trim(), freelancerAnswer: answerText(f), clientAnswer: answerText(c) });
  }

  return (
    <section className={box}>
      <h2 className="font-semibold">{scenario.prompt}</h2>
      <p>{worker}: {answerText(f)}</p>
      <p>Client: {answerText(c)}</p>
      <p className="my-2 font-semibold capitalize">{done ? 'Approved by both' : match}</p>
      <label className="block text-sm">Final wording (talk it over, then both approve)
        <input className={field} value={wording} onChange={e => { setWording(e.target.value); setOk({ freelancer: false, client: false }); onChange({ wording: e.target.value, freelancer: false, client: false }); }} disabled={done} />
      </label>
      <div className="mt-2 flex flex-wrap gap-2">
        {(['freelancer', 'client'] as Who[]).map(who => (
          <button key={who} className={button} disabled={ok[who] || !wording.trim()} onClick={() => approve(who)}>
            {ok[who] ? `${who === 'client' ? 'client' : worker.toLowerCase()} approved` : `Approve as ${who === 'client' ? 'client' : worker.toLowerCase()}`}
          </button>
        ))}
      </div>
    </section>
  );
}

export default function Expectations({ worker, scenarios, saved, onProgress, onAgain, onCompared, onApproved }: Props) {
  const [step, setStep] = useState<Progress['step']>(saved?.step ?? 'freelancer');
  const [answers, setAnswers] = useState<Progress['answers']>(saved?.answers ?? { freelancer: {}, client: {} });
  const [agreed, setAgreed] = useState<Progress['agreed']>(saved?.agreed ?? {});
  const started = Object.keys(answers.freelancer).length > 0;
  useEffect(() => { if (started) onProgress?.({ step, answers, agreed }); }, [started, step, answers, agreed]); // eslint-disable-line
  const page = 'mx-auto max-w-2xl space-y-4 p-4 text-left text-slate-900';

  if (scenarios.length === 0) return <div className={page}>No open decisions to compare yet.</div>;

  if (step === 'handoff') return (
    <div className={page}>
      <h1 className="font-display text-3xl">Pass the device to the client</h1>
      <p>The first answers are hidden.</p>
      <button className={button} onClick={() => { window.scrollTo(0, 0); setStep('client'); }}>I’m the client, start</button>
    </div>
  );

  if (step === 'reveal') {
    const s = summarise(scenarios.map(x => compare(answers.freelancer[x.id], answers.client[x.id])));
    return (
      <div className={page}>
        <h1 className="font-display text-3xl">How your answers compare</h1>
        <p>Answered: {s.answered}. Matching: {s.matching}. Conflicting: {s.conflicting}. Unresolved: {s.unresolved}.</p>
        <p>Agreement: {s.agreement === null ? 'nothing to compare yet' : `${s.agreement}% of comparable answers`}</p>
        {scenarios.map(x => <Result key={x.id} worker={worker} scenario={x} f={answers.freelancer[x.id]} c={answers.client[x.id]} saved={agreed[x.id]} onChange={a => setAgreed(all => ({ ...all, [x.id]: a }))} onApproved={onApproved} />)}
        {onAgain && <button className="rounded-lg border border-slate-400 px-4 py-2" onClick={() => { window.scrollTo(0, 0); onAgain(); }}>Start again with the open questions</button>}
      </div>
    );
  }

  const mine = answers[step];
  const set = (id: string, a: Answer) => setAnswers(all => ({ ...all, [step]: { ...all[step], [id]: a } }));
  return (
    <div className={page}>
      <h1 className="font-display text-3xl">{step === 'client' ? 'Client' : worker}’s turn</h1>
      <p>Answer on your own. These are possible choices, not agreed requirements.</p>
      {scenarios.map(x => (
        <fieldset key={`${step}-${x.id}`} className={box}>
          <legend className="float-left mb-2 w-full font-semibold">{x.prompt}</legend>
          {[...x.options, OTHER, UNSURE].map(option => (
            <label key={option} className="flex gap-2 py-1">
              <input type="radio" name={`${step}-${x.id}`} checked={mine[x.id]?.choice === option} onChange={() => set(x.id, { choice: option })} />
              {option}
            </label>
          ))}
          {mine[x.id]?.choice === OTHER && (
            <input className={field} aria-label="Your answer" placeholder="Type your answer" value={mine[x.id].other ?? ''} onChange={e => set(x.id, { choice: OTHER, other: e.target.value })} />
          )}
        </fieldset>
      ))}
      <button className={button} disabled={!scenarios.every(x => isComplete(mine[x.id]))}
        onClick={() => {
          window.scrollTo(0, 0);
          if (step === 'client') onCompared?.(scenarios.map(x => ({ requirementId: x.requirementId, freelancer: answerText(answers.freelancer[x.id]), client: answerText(answers.client[x.id]) })));
          setStep(step === 'freelancer' ? 'handoff' : 'reveal');
        }}>
        Submit my answers
      </button>
    </div>
  );
}
