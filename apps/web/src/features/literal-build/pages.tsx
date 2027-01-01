import { lazy, Suspense, useState, type ReactNode } from 'react';
import { Link } from '@/components/ui/Link';
import { isDomain, workerName } from '@briefready/shared';
import { recall, remember } from '@/lib/remember';
import { openQuestions, usable, useBrief, type Project } from '../../store';
import Checkin from '../checkin/Checkin';
import { buildDisputes } from '../disputes/templates';
import Disputes from '../disputes/Disputes';
import Expectations, { type OnCompared, type Progress } from '../expectations/Expectations';
import Remote from '../expectations/Remote';
import { buildScenarios, type Scenario } from '../expectations/scenarios';
import type { Aspect } from '../visual-resolver/styles';
import VisualResolver from '../visual-resolver/VisualResolver';
import LiteralBuild from './LiteralBuild';

const DependencyGraph = lazy(() => import('../dependencies/DependencyGraph').then(m => ({ default: m.DependencyGraph })));
const button = 'rounded-lg border border-slate-400 px-3 py-1.5 text-sm';

const NoProject = () => (
  <div className="mx-auto max-w-2xl space-y-3 p-4">
    <h1 className="font-display text-3xl">No project yet</h1>
    <p>Paste a client request on the <Link className="underline" to="/start">Start page</Link> first.</p>
  </div>
);

/** Large projects that also need a brand look. A sample web page says nothing about a bridge. */
const BRANDED = new Set<string>(['marketing', 'product_launch']);

function BuildPage() {
  const p = useBrief(s => s.project);
  if (!p) return <NoProject />;
  const approved = Object.keys(p.overrides).filter(id => p.overrides[id].basis === 'approved');
  const look = p.requirements.filter(r => r.id.startsWith('look:')).map(r => ({ aspect: r.id.slice(5) as Aspect, value: r.description }));
  return (
    <div className="space-y-8 pb-8">
      <LiteralBuild type={p.projectType} requirements={p.requirements} messages={p.messages} approvedIds={approved} />
      {(!isDomain(p.projectType) || BRANDED.has(p.projectType) || look.length > 0) && <VisualResolver key={p.id} initial={look} onChange={parts => useBrief.getState().setLook(parts)} />}
      <section className="mx-auto max-w-5xl px-4">
        <Suspense fallback={<p role="status">Loading the map…</p>}><DependencyGraph /></Suspense>
      </section>
    </div>
  );
}

const ROUND = 'briefready.expect';
interface Round { scenarios: Scenario[]; progress?: Progress }

/** Keeps both answers. Conflicts stay open until both sides approve one wording. */
const saveAnswers: OnCompared = answers => {
  const { project, recordAnswer } = useBrief.getState();
  for (const a of answers) if (project?.requirements.some(r => r.id === a.requirementId)) {
    recordAnswer(a.requirementId, 'freelancer', a.freelancer);
    recordAnswer(a.requirementId, 'client', a.client);
  }
};

function Compare({ p }: { p: Project }) {
  const [online, setOnline] = useState(false);
  // Fixed at the start, so approving one decision does not remove the others from the screen.
  // Leaving the page or refreshing it keeps the questions, the answers and the wording that is being agreed.
  const [round, setRound] = useState<Round>(() => recall<Round>(ROUND, p.id, 'browser') ?? { scenarios: buildScenarios(p) });
  const { scenarios } = round;
  const keep = (progress: Progress) => remember(ROUND, p.id, { scenarios, progress }, 'browser');
  const again = () => { const fresh = { scenarios: buildScenarios(useBrief.getState().project ?? p) }; remember(ROUND, p.id, fresh, 'browser'); setRound(fresh); };
  return (
    <>
      <p className="mx-auto max-w-2xl p-4 pb-0"><button className={button} onClick={() => setOnline(!online)}>{online ? 'Use one device instead' : 'Use two devices instead'}</button></p>
      {online ? <Remote scenarios={scenarios} onCompared={saveAnswers} /> : (
        <Expectations key={JSON.stringify(scenarios.map(x => x.id)) + !round.progress} worker={workerName(p.projectType)} scenarios={scenarios} saved={round.progress} onProgress={keep} onAgain={again} onCompared={saveAnswers} onApproved={d => {
          const { setFinalWording, approveDecision } = useBrief.getState();
          setFinalWording(d.requirementId, d.finalWording);
          approveDecision(d.requirementId, 'freelancer');
          approveDecision(d.requirementId, 'client');
        }} />
      )}
    </>
  );
}
function ExpectationsPage() {
  const p = useBrief(s => s.project);
  // A link from the freelancer or client must open without a project in this browser.
  const [linked] = useState(window.location.hash.length > 1);
  if (linked) return <Remote scenarios={[]} onCompared={p ? saveAnswers : undefined} />;
  return p ? <Compare key={p.id} p={p} /> : <NoProject />;
}

function CheckinPage() {
  const p = useBrief(s => s.project);
  const [all, setAll] = useState(false);
  const open = p ? openQuestions(p) : [];
  const own = window.location.hash.length <= 1;
  if (!p && own) return <NoProject />;
  return (
    <>
      {own && open.length > 5 && <p className="mx-auto max-w-xl p-4 pb-0"><button className={button} onClick={() => setAll(!all)}>{all ? 'Send only the top 5 questions' : `Send all ${open.length} questions`}</button></p>}
      <Checkin
        questions={all ? open : open.slice(0, 5)}
        matches={replies => replies.filter(r => open.some(q => q.id === r.id && usable(q, r.answer.replace(/^Something else: /, '')))).length}
        onImport={replies => useBrief.getState().importClientAnswers(replies.map(r => ({ questionId: r.id, answer: r.answer })))}
      />
    </>
  );
}

function DisputesPage() {
  const p = useBrief(s => s.project);
  if (!p) return <NoProject />;
  return <Disputes worker={workerName(p.projectType)} disputes={buildDisputes(p)} isAdded={text => p.questions.some(q => q.state === 'open' && q.text === text)}
    onAddQuestion={(requirementId, text) => useBrief.getState().addQuestion(text, { requirementId })} />;
}

export const personCPages: Record<string, ReactNode> = {
  '/build': <BuildPage />,
  '/expectations': <ExpectationsPage />,
  '/checkin': <CheckinPage />,
  '/disputes': <DisputesPage />,
};
