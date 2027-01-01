import { ArrowRight, FileText, GitCompare, Hammer, Link2, Lock, MessagesSquare, Puzzle, Users, type LucideIcon } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { Logo } from "@/components/ui/Logo";
import { PROJECT_TYPE_GROUPS, PROJECT_TYPE_LABELS } from "@briefready/shared";
import { useBrief } from "@/store";
import { MessageDiagram, MismatchDiagram, StepsDiagram } from "./diagrams";

const TOOLS: [LucideIcon, string, string, string][] = [
  [Hammer, "Literal Build", "/build", "See a simple drawing of what you would get from only the words that were said. Empty spots show what is missing."],
  [Users, "Expectations", "/expectations", "You and your client answer the same questions without seeing each other’s answers. Then compare."],
  [Link2, "Check-in", "/checkin", "Send your questions to the client with a link or a QR code."],
  [MessagesSquare, "Disputes", "/disputes", "Read made-up examples of arguments that could happen, and the question that stops each one."],
  [FileText, "Brief", "/brief", "Get a project brief and a checklist. Copy them, or save a PDF or Word file."],
  [GitCompare, "Scope", "/scope", "When the client asks for something new, compare it with what you both agreed."],
];
const FAQ: [string, ReactNode][] = [
  ["Do I need an account?", "No. Open the Start page and paste a message. There is no sign-up and nothing to pay."],
  ["Does it change my client’s words?", "No. The message stays exactly as it was written. Every clear point shows the words it came from."],
  ["Can it make mistakes?", <>Yes. Please check the result and correct anything that is wrong. Your correction always wins. You can see <Link className="text-accent underline" to="/accuracy">how we measured it</Link>.</>],
  ["Which languages can I use?", "It works best with English, and it also knows some common Hinglish words, such as “jaldi” and “accha sa”."],
  ["Does my client need anything?", "Only a browser. They open your link, answer, and send the answers back."],
];

const primary = "inline-flex items-center justify-center gap-2 rounded-xl bg-strong px-6 py-3 font-medium text-[#fff] transition hover:opacity-90";
const secondary = "inline-flex items-center justify-center gap-2 rounded-xl border border-line bg-[var(--card)] px-6 py-3 font-medium transition hover:border-accent";

const Section = ({ id, title, lead, children }: { id?: string; title: string; lead?: string; children: ReactNode }) => (
  <section id={id} className="mx-auto max-w-6xl scroll-mt-28 px-4 py-12 sm:py-16">
    <h2 className="max-w-3xl font-display text-3xl sm:text-4xl">{title}</h2>
    {lead ? <p className="mt-3 max-w-2xl text-lg text-muted">{lead}</p> : null}
    <div className="mt-8">{children}</div>
  </section>
);

/** A link only when there is a project for it to open. */
const Tool = ({ to, children }: { to: string | null; children: ReactNode }) => {
  const look = "flex h-full flex-col rounded-2xl border border-line bg-[var(--card)] p-5 shadow-lift";
  return to ? <Link to={to} className={`group transition hover:border-accent ${look}`}>{children}</Link> : <div className={look}>{children}</div>;
};

export function HomePage() {
  const { search, hash } = useLocation();
  const saved = useBrief((s) => !!s.project);
  useEffect(() => { if (hash) document.getElementById(hash.slice(1))?.scrollIntoView(); }, [hash]);
  // The Chrome extension opens the site with a one-time ID. The Start page receives the message.
  if (new URLSearchParams(search).has("ext")) return <Navigate to={`/start${search}`} replace />;

  return (
    <>
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 lg:grid-cols-2 lg:py-20">
        <div>
          <p className="flex items-center gap-3 font-display text-2xl"><Logo size={48} /> BriefReady</p>
          <h1 className="mt-6 font-display text-4xl leading-tight sm:text-5xl">Know what your client really wants, before you start.</h1>
          <p className="mt-5 text-lg text-muted">Client messages are often short and easy to misunderstand. BriefReady shows you what is clear, what is not clear, and what nobody has said yet, so you can both agree first.</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link to="/start" className={primary}>Check a client message <ArrowRight size={18} aria-hidden /></Link>
            {saved ? <Link to="/analysis" className={secondary}>Open my saved project</Link> : <a href="#how" className={secondary}>See how it works</a>}
          </div>
          <p className="mt-4 text-sm text-muted">No sign-up. The first check runs on your own device.</p>
        </div>
        <MessageDiagram />
      </section>

      <div className="border-y border-line bg-slate-50">
        <Section title="Same words, different pictures" lead="Most arguments start with a small word that two people understand in two ways.">
          <div className="mx-auto max-w-3xl"><MismatchDiagram /></div>
        </Section>
      </div>

      <Section id="how" title="How it works" lead="Four steps, from a messy message to a clear plan.">
        <StepsDiagram />
      </Section>

      <div className="border-y border-line bg-slate-50">
        <Section title="What you can do here" lead={saved ? "Every tool uses your saved project." : "Start with a message. Then all of these open together."}>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {TOOLS.map(([Icon, title, to, text]) => (
              <li key={to}>
                <Tool to={saved ? to : null}>
                  <Icon size={24} className="text-accent" aria-hidden />
                  <span className="mt-3 flex items-center gap-2 font-display text-xl">{title} {saved ? <ArrowRight size={16} className="text-accent transition motion-safe:group-hover:translate-x-1" aria-hidden /> : null}</span>
                  <span className="mt-2 text-sm text-muted">{text}</span>
                </Tool>
              </li>
            ))}
          </ul>
          <div className="mt-6 flex flex-col items-start gap-4 rounded-2xl border border-line bg-[var(--card)] p-5 shadow-lift sm:flex-row sm:items-center">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent"><Puzzle size={26} aria-hidden /></span>
            <p className="flex-1"><strong className="block font-display text-xl font-normal">Use it inside Gmail and WhatsApp Web</strong><span className="text-sm text-muted">With our Chrome extension, select a message, right-click it and choose Check with BriefReady.</span></p>
            <Link to="/extension" className={secondary}>Get the extension</Link>
          </div>
        </Section>
      </div>

      <Section id="about" title="About BriefReady">
        <div className="grid gap-8 lg:grid-cols-2">
          <div className="space-y-4 text-lg text-muted">
            <p>BriefReady is for freelancers, teams and companies, and for the clients they work with. Use it for a logo that takes a week or for a city plan that takes ten years.</p>
            <p>We want both sides to find a misunderstanding on the first day, not on the last day.</p>
            <p className="text-ink">Our rule is simple: we never guess. If the client did not say it, we show <strong>To be confirmed</strong>.</p>
          </div>
          <div id="privacy" className="scroll-mt-28 rounded-2xl border border-line bg-[var(--card)] p-6 shadow-lift">
            <h3 className="flex items-center gap-2 font-display text-2xl"><Lock size={22} className="text-accent" aria-hidden /> Your messages stay private</h3>
            <ul className="mt-4 list-disc space-y-2 pl-5 text-muted">
              <li>Your project is saved only in your browser. You can delete it on the Brief page.</li>
              <li>The first check does not send your text anywhere.</li>
              <li>If something is unclear to us, we can pass the message to an AI service called Groq. We ask you first. If you choose “always”, later unclear messages are sent without asking, until you turn it off.</li>
              <li>Check-in links hold the questions. Anyone who has the link can read them.</li>
              <li>If you compare answers on two devices, the questions and answers are saved online. The link stops working after 7 days.</li>
            </ul>
          </div>
        </div>
      </Section>

      <div className="border-t border-line">
        <Section id="projects" title="For small and big projects" lead="BriefReady sees what kind of project it is and asks the questions that fit it.">
          <div className="grid gap-4 sm:grid-cols-2">
            {PROJECT_TYPE_GROUPS.map(([title, types]) => (
              <div key={title} className="rounded-2xl border border-line bg-[var(--card)] p-5 shadow-lift">
                <h3 className="font-display text-xl">{title}</h3>
                <ul className="mt-3 flex flex-wrap gap-2 text-sm">{types.filter((t) => t !== "other").map((t) => <li key={t} className="rounded-full bg-line/50 px-3 py-1">{PROJECT_TYPE_LABELS[t]}</li>)}</ul>
              </div>
            ))}
          </div>
        </Section>
      </div>

      <div className="border-t border-line bg-slate-50">
        <Section title="Common questions">
          <div className="max-w-3xl space-y-3">
            {FAQ.map(([q, a]) => (
              <details key={q} className="rounded-xl border border-line bg-[var(--card)] p-4">
                <summary className="cursor-pointer font-medium">{q}</summary>
                <p className="mt-2 text-muted">{a}</p>
              </details>
            ))}
          </div>
          <div className="mt-10 flex flex-col items-start gap-4 rounded-3xl bg-strong p-6 text-[#fff] sm:flex-row sm:items-center sm:p-8">
            <p className="flex-1 font-display text-2xl">Have a message from a client? Check it now.</p>
            <Link to="/start" className="inline-flex items-center gap-2 rounded-xl bg-[#fff] px-6 py-3 font-medium text-[#8f3a0f] transition hover:opacity-90">Get started <ArrowRight size={18} aria-hidden /></Link>
          </div>
        </Section>
      </div>
    </>
  );
}
