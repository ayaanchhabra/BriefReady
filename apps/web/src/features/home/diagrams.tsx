import { Check, CircleDashed, CircleHelp, ClipboardPaste, Eye, FileCheck2, Handshake, MessageSquareText, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

const mark = { clear: "bg-confirmed/20", unclear: "bg-unclear/20 underline decoration-2 decoration-[var(--amber)] underline-offset-4" };
const Said = ({ as, children }: { as: keyof typeof mark; children: ReactNode }) => <mark className={`rounded px-0.5 text-ink ${mark[as]}`}>{children}</mark>;

const RESULT: [LucideIcon, string, string, string][] = [
  [Check, "Clear", "Menu page, contact form, client sends photos", "border-confirmed text-confirmed"],
  [CircleHelp, "Not clear", "“Modern” and “ASAP” can mean many things", "border-unclear text-unclear"],
  [CircleDashed, "Nobody said", "How many pages? Who writes the text?", "border-missing text-missing"],
];

/** One message goes in, three groups come out. */
export function MessageDiagram() {
  return (
    <figure aria-label="Example: a client's message is sorted into clear, not clear and not said" className="rounded-3xl border border-line bg-[var(--card)] p-5 shadow-lift sm:p-6">
      <figcaption className="text-xs font-medium uppercase tracking-wide text-muted">Example</figcaption>
      <div className="mt-3 flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-line"><MessageSquareText size={18} aria-hidden /></span>
        <div className="rounded-2xl rounded-tl-sm bg-slate-50 p-4 leading-8">
          <p className="text-xs leading-5 text-muted">Client</p>
          Need a <Said as="unclear">modern</Said> website for my bakery. It should have a <Said as="clear">menu page</Said> and a <Said as="clear">contact form</Said>. <Said as="clear">I’ll send the photos</Said>. Need it <Said as="unclear">ASAP</Said>.
        </div>
      </div>
      <Down />
      <ul className="space-y-2.5">
        {RESULT.map(([Icon, title, text, look]) => (
          <li key={title} className={`flex items-start gap-3 rounded-xl border-l-4 bg-slate-50 px-4 py-2.5 ${look}`}>
            <Icon size={20} className="mt-0.5 shrink-0" aria-hidden />
            <span><strong className="block text-sm">{title}</strong><span className="text-sm text-ink">{text}</span></span>
          </li>
        ))}
      </ul>
    </figure>
  );
}

const Down = () => (
  <svg viewBox="0 0 24 36" className="mx-auto my-2 h-9 w-6 text-accent" aria-hidden><path d="M12 2v28m-7-7 7 8 7-8" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
);

/** The same word, two pictures in two heads. */
export function MismatchDiagram() {
  return (
    <figure aria-label="Example: the client and the freelancer understand the word simple in different ways" className="rounded-3xl border border-line bg-[var(--card)] p-5 shadow-lift sm:p-8">
      <p className="mx-auto w-fit rounded-2xl bg-strong px-5 py-3 text-center text-lg font-medium text-[#fff]">“Keep the website simple.”</p>
      <svg viewBox="0 0 400 56" className="mx-auto block h-12 w-full max-w-md text-accent" aria-hidden><path d="M200 2C200 34 100 18 100 50M200 2c0 32 100 16 100 48" fill="none" stroke="currentColor" strokeWidth="2.5" strokeDasharray="6 5" strokeLinecap="round" /></svg>
      <div className="grid grid-cols-2 gap-3 sm:gap-6">
        <Idea who="The client thinks" text="A plain look, with every feature">
          <rect x="10" y="10" width="140" height="80" rx="8" /><path d="M22 26h36M22 42h52M22 56h52M22 70h36M90 26h48v20H90zM90 56h20v20H90zM118 56h20v20h-20z" />
        </Idea>
        <Idea who="The freelancer thinks" text="Only one page, few features">
          <rect x="10" y="10" width="140" height="80" rx="8" /><path d="M50 36h60M62 52h36" /><rect x="62" y="64" width="36" height="12" rx="6" />
        </Idea>
      </div>
      <div className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
        <p className="rounded-xl border-l-4 border-[var(--danger)] bg-slate-50 p-4"><strong className="block">Found after the work</strong>Work is done again, and both sides are unhappy.</p>
        <p className="rounded-xl border-l-4 border-confirmed bg-slate-50 p-4"><strong className="block">Found before the work</strong>One short question fixes it.</p>
      </div>
    </figure>
  );
}
const Idea = ({ who, text, children }: { who: string; text: string; children: ReactNode }) => (
  <div className="rounded-2xl bg-slate-50 p-3 text-center sm:p-4">
    <p className="text-sm font-medium">{who}</p>
    <svg viewBox="0 0 160 100" className="mx-auto my-2 w-full max-w-44 fill-none stroke-muted stroke-[2.5]" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{children}</svg>
    <p className="text-sm text-muted">{text}</p>
  </div>
);

const STEPS: [LucideIcon, string, string][] = [
  [ClipboardPaste, "Paste", "Put in the message your client sent on WhatsApp or email."],
  [Eye, "See", "Find out what is clear, what is not, and what nobody said."],
  [Handshake, "Agree", "Ask the right questions. You and your client settle each point."],
  [FileCheck2, "Build", "Get a clean brief and checklist, then start work."],
];
export function StepsDiagram() {
  return (
    <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
      {STEPS.map(([Icon, title, text], i) => (
        <li key={title} className="relative rounded-2xl border border-line bg-[var(--card)] p-5 shadow-lift">
          <div className="flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-xl bg-accent/15 text-accent"><Icon size={22} aria-hidden /></span>
            <span className="font-display text-2xl">{i + 1}. {title}</span>
          </div>
          <p className="mt-3 text-sm text-muted">{text}</p>
          {i < 3 ? <svg viewBox="0 0 32 24" className="absolute -right-8 top-1/2 hidden h-6 w-8 -translate-y-1/2 text-accent lg:block" aria-hidden><path d="M5 12h21m-6-6 6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg> : null}
        </li>
      ))}
    </ol>
  );
}
