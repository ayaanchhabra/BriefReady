import { NavLink, Outlet } from "react-router-dom";
import { ThemeToggle } from "./ThemeToggle";

const links = [
  { to: "/", label: "Home" },
  { to: "/analysis", label: "Analysis" },
  { to: "/build", label: "Literal Build" },
  { to: "/expectations", label: "Expectations" },
  { to: "/checkin", label: "Check-in" },
  { to: "/disputes", label: "Disputes" },
  { to: "/brief", label: "Brief" },
  { to: "/scope", label: "Scope" },
];

export function AppLayout() {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-line bg-paper/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3">
          <NavLink to="/" className="font-display text-lg tracking-tight">
            BriefReady
          </NavLink>
          <nav className="flex min-w-0 flex-1 gap-1 overflow-x-auto text-sm" aria-label="Primary">
            {links.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                end={l.to === "/"}
                className={({ isActive }) =>
                  `whitespace-nowrap rounded-lg px-3 py-1.5 ${isActive ? "bg-line text-ink" : "text-muted hover:text-ink"}`
                }
              >
                {l.label}
              </NavLink>
            ))}
          </nav>
          <ThemeToggle />
        </div>
      </header>
      <main>
        <Outlet />
      </main>
    </div>
  );
}
