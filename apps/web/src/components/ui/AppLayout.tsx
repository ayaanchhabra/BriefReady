import { House, Puzzle } from "lucide-react";
import { useEffect, useRef } from "react";
import { Link, NavLink, Outlet, ScrollRestoration, useLocation } from "react-router-dom";
import { Logo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";

const links = [
  { to: "/", label: "Home" },
  { to: "/start", label: "Start" },
  { to: "/analysis", label: "Analysis" },
  { to: "/build", label: "Literal Build" },
  { to: "/expectations", label: "Expectations" },
  { to: "/checkin", label: "Check-in" },
  { to: "/disputes", label: "Disputes" },
  { to: "/brief", label: "Brief" },
  { to: "/scope", label: "Scope" },
];
const OTHER_TITLES: Record<string, string> = { "/extension": "Chrome extension", "/accuracy": "Accuracy" };

export function AppLayout() {
  const { pathname, hash } = useLocation();
  // A client who opens a question link sees only the questions, not the freelancer's tools.
  const guest = pathname === "/checkin" && hash.startsWith("#q=");
  const nav = useRef<HTMLElement>(null);

  useEffect(() => {
    const name = links.find((l) => l.to === pathname)?.label ?? OTHER_TITLES[pathname];
    document.title = !name || pathname === "/" ? "BriefReady: agree before you build" : `${name} | BriefReady`;
    // On a phone the menu scrolls sideways, so bring the open page into view.
    const bar = nav.current, open = bar?.querySelector<HTMLElement>("[aria-current=page]");
    if (bar && open) bar.scrollLeft = open.offsetLeft - (bar.clientWidth - open.offsetWidth) / 2;
  }, [pathname]);

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-strong focus:px-4 focus:py-2 focus:text-[#fff]">Skip to content</a>
      <header className="sticky top-0 z-30 border-b border-line bg-paper/95 backdrop-blur print:hidden">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 px-4 pt-2 lg:flex-nowrap lg:py-2.5">
          <Link to="/" className="flex items-center gap-2 font-display text-xl tracking-tight" aria-label="BriefReady home">
            <Logo /> BriefReady
          </Link>
          {guest ? null : <nav ref={nav} className="relative order-last flex w-full min-w-0 gap-1 overflow-x-auto py-2 text-sm lg:order-none lg:w-auto lg:flex-1 lg:py-0" aria-label="Primary">
            {links.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                end={l.to === "/"}
                className={({ isActive }) =>
                  `inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 ${isActive ? "bg-line font-medium text-ink" : "text-muted hover:text-ink"}`
                }
              >
                {l.to === "/" ? <House size={16} aria-hidden /> : null}
                {l.label}
              </NavLink>
            ))}
          </nav>}
          <div className={`ml-auto flex items-center gap-1 ${guest ? "pb-2 lg:pb-0" : "lg:ml-0"}`}>
            {guest ? null : <NavLink
              to="/extension"
              title="Get the Chrome extension"
              className={({ isActive }) => `inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-2 text-sm ${isActive ? "bg-line text-ink" : "text-accent hover:bg-line/60"}`}
            >
              <Puzzle size={18} aria-hidden /> <span className="lg:sr-only xl:not-sr-only">Extension</span>
            </NavLink>}
            <ThemeToggle />
          </div>
        </div>
      </header>
      <main id="content" className="flex-1">
        <Outlet />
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
      <ScrollRestoration />
    </div>
  );
}
