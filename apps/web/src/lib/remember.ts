/** Small notes that survive a refresh. `tab` notes are gone when the tab closes. A browser that refuses storage only loses this comfort. */
type Place = "tab" | "browser";
const store = (place: Place) => (place === "tab" ? sessionStorage : localStorage);

export function recall<T>(key: string, owner: string, place: Place = "tab"): T | null {
  try {
    const note = JSON.parse(store(place).getItem(key) ?? "null") as { owner: string; value: T } | null;
    return note && note.owner === owner ? note.value : null;
  } catch { return null; }
}
export function remember(key: string, owner: string, value: unknown, place: Place = "tab") {
  try { store(place).setItem(key, JSON.stringify({ owner, value })); } catch { /* not kept */ }
}
export function forget(key: string, place: Place = "tab") {
  try { store(place).removeItem(key); } catch { /* nothing to remove */ }
}
