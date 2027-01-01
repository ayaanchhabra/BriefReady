import { ArrowLeft, ArrowRight, Puzzle, X } from "lucide-react";
import { useEffect, useRef, type MouseEvent } from "react";
import { Outlet, ScrollRestoration, useLocation } from "react-router-dom";
import { closeInfo, closeTo, isKnown, pageOf, placeKey, WORKSPACE } from "@/app/pages";
import { useBrief } from "@/store";
import { Link } from "./Link";
import { Logo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";

const TITLES: Record<string, string> = { "/start": "Start", "/extension": "Chrome extension", "/accuracy": "Accuracy", ...Object.fromEntries(WORKSPACE.map((l) => [l.to, l.label])) };

export function AppLayout() {
  const { pathname, hash } = useLocation();
  const project = useBrief((s) => !!s.project);
  const page = pageOf(pathname);
  // A client who opens a question link sees only the questions, not the freelancer's tools.
  const guest = (pathname === "/checkin" && hash.startsWith("#q=")) || (pathname === "/expectations" && hash.length > 1 && !project);
  const tools = page === "workspace" && !guest;
  const at = tools ? WORKSPACE.findIndex((l) => l.to === pathname) : -1;
  const back = WORKSPACE[at - 1], next = at >= 0 ? WORKSPACE[at + 1] : undefined;
  const info = page === "home" && pathname !== "/";
  const closes = guest || pathname === "/" ? null : page === "workspace" ? { to: "/start", label: "Close and go back to Start" } : { to: "/", label: info ? "Close and go back" : "Close and go back to Home" };
  const nav = useRef<HTMLElement>(null);

  useEffect(() => {
    document.title = TITLES[pathname] ? `${TITLES[pathname]} | BriefReady` : !isKnown(pathname) ? "Page not found | BriefReady" : "BriefReady: agree before you build";
    // On a phone the menu scrolls sideways, so bring the open page into view.
    const bar = nav.current, item = bar?.querySelector<HTMLElement>("[aria-current=page]");
    if (bar && item) bar.scrollLeft = item.offsetLeft - (bar.clientWidth - item.offsetWidth) / 2;
  }, [pathname, project]);

  // The footer stays while Home and its information pages change, so a clicked link there would keep the Enter key.
  useEffect(() => { if (page === "home" && document.activeElement instanceof HTMLElement) document.activeElement.blur(); }, [pathname, page]);

  function close(e: MouseEvent, to: string) {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
    e.preventDefault();
    if (info) closeInfo();
    else closeTo(to);
  }

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-strong focus:px-4 focus:py-2 focus:text-[#fff]">Skip to content</a>
      <header className="sticky top-0 z-30 border-b border-line bg-paper/95 backdrop-blur print:hidden">
        <div className={`mx-auto flex max-w-7xl items-center gap-x-4 px-4 pt-2 lg:flex-nowrap lg:py-2.5 ${tools ? "flex-wrap" : "pb-2"}`}>
          <Link to="/" className="flex items-center gap-2 font-display text-xl tracking-tight" aria-label="BriefReady home">
            <Logo /> BriefReady
          </Link>
          {tools ? <nav ref={nav} className="relative order-last flex w-full min-w-0 gap-1 overflow-x-auto py-2 text-sm lg:order-none lg:w-auto lg:flex-1 lg:py-0" aria-label="Primary">
            {WORKSPACE.map((l) => (
              <Link
                key={l.to}
                to={l.to}
                aria-current={l.to === pathname ? "page" : undefined}
                className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-lg px-3 py-1.5 ${l.to === pathname ? "bg-line font-medium text-ink" : "text-muted hover:text-ink"}`}
              >
                {l.label}
              </Link>
            ))}
          </nav> : null}
          <div className={`ml-auto flex items-center gap-1 ${tools ? "lg:ml-0" : ""}`}>
            {guest || pathname === "/extension" ? null : <Link
              to="/extension"
              title="Get the Chrome extension"
              aria-label="Extension"
              className="inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-sm text-accent hover:bg-line/60"
            >
              <Puzzle size={18} aria-hidden /> <span className={`hidden ${tools ? "xl:inline" : "sm:inline"}`}>Extension</span>
            </Link>}
            <ThemeToggle />
            {closes ? <a href={closes.to} onClick={(e) => close(e, closes.to)} aria-label={closes.label} title={closes.label} className="ml-1 inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-line px-3 text-sm font-medium hover:border-accent">
              <X size={16} aria-hidden /> Close
            </a> : null}
          </div>
        </div>
      </header>
      <main id="content" className="flex-1">
        <Outlet />
        {back || next ? (
          <nav aria-label="Next step" className="mx-auto mt-4 flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 print:hidden">
            {back ? <Link to={back.to} className="inline-flex items-center gap-2 rounded-xl border border-line bg-[var(--card)] px-4 py-2.5 text-sm font-medium hover:border-accent"><ArrowLeft size={16} aria-hidden /> {back.label}</Link> : null}
            {next ? <Link to={next.to} className="ml-auto inline-flex items-center gap-2 rounded-xl bg-strong px-4 py-2.5 text-sm font-medium text-[#fff] hover:opacity-90">Next: {next.label} <ArrowRight size={16} aria-hidden /></Link> : null}
          </nav>
        ) : null}
      </main>
      <footer className="mt-12 border-t border-line text-sm text-muted print:hidden">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-6">
          <span className="flex items-center gap-2 text-ink"><Logo size={20} /> BriefReady</span>
          <span className="mr-auto">Discover disagreements before development begins.</span>
          <Link to="/#privacy" className="hover:text-ink">Privacy</Link>
          <Link to="/accuracy" className="hover:text-ink">Accuracy</Link>
          <Link to="/extension" className="hover:text-ink">Chrome extension</Link>
        </div>
      </footer>
      <ScrollRestoration getKey={placeKey} />
    </div>
  );
}
