import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";

type Toast = { id: number; text: string; undo?: () => void };
type Push = (text: string, undo?: () => void) => void;

const ToastCtx = createContext<Push>(() => undefined);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const next = useRef(0);
  const drop = useCallback((id: number) => setItems((prev) => prev.filter((t) => t.id !== id)), []);
  const push = useCallback<Push>((text, undo) => {
    const id = ++next.current;
    // Only the newest change can be undone, so an older Undo button goes away.
    setItems((prev) => [...(undo ? prev.filter((t) => !t.undo) : prev), { id, text, undo }]);
    window.setTimeout(() => drop(id), undo ? 10000 : 2800);
  }, [drop]);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div role="status" className="pointer-events-none fixed bottom-4 right-4 z-50 flex flex-col gap-2 print:hidden">
        {items.map((t) => (
          <div key={t.id} className="pointer-events-auto flex items-center gap-3 rounded-lg bg-ink px-4 py-2 text-sm text-paper shadow-lift">
            {t.text}
            {t.undo ? <button type="button" className="font-semibold underline" onClick={() => { t.undo!(); drop(t.id); }}>Undo</button> : null}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export function useToast() {
  return useContext(ToastCtx);
}
