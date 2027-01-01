/** BriefReady is three separate HTML pages. Home and its two information pages share index.html. */
export type PageName = "home" | "start" | "workspace";

export const WORKSPACE = [
  { to: "/analysis", label: "Analysis" },
  { to: "/build", label: "Literal Build" },
  { to: "/expectations", label: "Expectations" },
  { to: "/checkin", label: "Check-in" },
  { to: "/disputes", label: "Disputes" },
  { to: "/brief", label: "Brief" },
  { to: "/scope", label: "Scope" },
];

const clean = (path: string) => path.split(/[?#]/)[0].replace(/\/+$/, "").replace(/\.html$/, "") || "/";

/** The address a path really belongs to. "/start/" and "/start.html" are both "/start". */
export function addressOf(path: string): string {
  const p = clean(path);
  if (p === "/workspace") return "/analysis";
  return p === "/start" || p === "/extension" || p === "/accuracy" || WORKSPACE.some((w) => w.to === p) ? p : "/";
}

/** False for an address that no page has, such as "/prcing". */
export const isKnown = (path: string) => addressOf(path) !== "/" || ["/", "/index"].includes(clean(path));

/** Which of the three HTML pages shows this path. */
export function pageOf(path: string): PageName {
  const p = addressOf(path);
  return p === "/start" ? "start" : WORKSPACE.some((w) => w.to === p) ? "workspace" : "home";
}

interface Visit { url: string | null; key: string; index: number }
/** The browser's list of visited pages in this tab. Older browsers do not have it. */
interface Visits { entries(): Visit[]; currentEntry: Visit | null; traverseTo(key: string): unknown }

/** Closes this page. It goes back to an earlier visit when there is one, so the Back button does not reopen what was closed. */
export function closeTo(path: string) {
  const visits = (window as unknown as { navigation?: Visits }).navigation;
  const now = visits?.currentEntry?.index ?? 0;
  const earlier = visits?.entries().filter((v) => v.index < now && v.url && new URL(v.url).pathname === path).at(-1);
  if (visits && earlier) visits.traverseTo(earlier.key);
  else window.location.replace(path);
}

/** Closes an information page, which can be opened from any other page. */
export function closeInfo() {
  const visits = (window as unknown as { navigation?: Visits }).navigation;
  const from = visits?.entries().filter((v) => v.index < (visits.currentEntry?.index ?? 0) && v.url && !/^\/(extension|accuracy)$/.test(new URL(v.url).pathname)).at(-1);
  if (visits && from) visits.traverseTo(from.key);
  else window.location.replace("/");
}

/** True when the Enter key was pressed on the page itself, not on a button, a link or a text box. */
export function isFreeEnter(e: KeyboardEvent) {
  return e.key === "Enter" && !e.repeat && !e.defaultPrevented && !e.isComposing && !e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey
    && !(e.target instanceof Element && e.target.closest("a,button,input,textarea,select,summary,[contenteditable],[role=dialog]"));
}

/** Each HTML page remembers its own scroll position. The router would use one name, "default", for all three. */
export const placeKey = (l: { key: string; pathname: string }) => (l.key === "default" ? `first:${l.pathname}` : l.key);

/** A page opened by a link starts at the top. Only Back, Forward and a refresh return to the old place. */
export function forgetPlace() {
  const [how] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
  if (how?.type !== "navigate") return;
  try {
    const name = "react-router-scroll-positions", places = JSON.parse(sessionStorage.getItem(name) ?? "{}");
    delete places[placeKey({ key: "default", pathname: window.location.pathname })];
    sessionStorage.setItem(name, JSON.stringify(places));
  } catch { /* nothing was remembered */ }
}
