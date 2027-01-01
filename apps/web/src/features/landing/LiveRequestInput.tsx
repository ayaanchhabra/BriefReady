import { findVagueMatches, type VagueTerm } from "@briefready/shared";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Card } from "@/components/ui";

function escapeHtml(s: string) {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function LiveRequestInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (next: string) => void;
}) {
  const ta = useRef<HTMLTextAreaElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<VagueTerm | null>(null);
  const matches = useMemo(() => findVagueMatches(value), [value]);

  const html = useMemo(() => {
    if (!value) return "";
    let cursor = 0;
    let out = "";
    for (const m of matches) {
      out += escapeHtml(value.slice(cursor, m.start));
      out += `<mark class="vague-mark">${escapeHtml(value.slice(m.start, m.end))}</mark>`;
      cursor = m.end;
    }
    out += escapeHtml(value.slice(cursor));
    // The last empty line needs something in it, or it would have no height.
    return out.replaceAll("\n", "<br/>") + (value.endsWith("\n") ? "&nbsp;" : "");
  }, [matches, value]);

  /** The visible words are a layer behind the text box, so they must scroll with it. */
  function syncScroll() {
    if (layer.current && ta.current) layer.current.scrollTop = ta.current.scrollTop;
  }
  useLayoutEffect(syncScroll, [html]);

  function inspectCaret() {
    const el = ta.current;
    if (!el) return;
    const i = el.selectionStart;
    const hit = matches.find((m) => i >= m.start && i <= m.end);
    setActive(hit?.term ?? null);
  }

  return (
    <div className="space-y-3">
      <div className="relative">
        <div
          ref={layer}
          aria-hidden
          className="pointer-events-none absolute inset-0 overflow-auto whitespace-pre-wrap break-words rounded-2xl border border-transparent px-4 py-3 font-sans text-base leading-7 text-ink"
          dangerouslySetInnerHTML={{ __html: html || "&nbsp;" }}
        />
        <textarea
          ref={ta}
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            setActive(null);
          }}
          onScroll={syncScroll}
          onClick={inspectCaret}
          onKeyUp={inspectCaret}
          spellCheck={false}
          placeholder="Paste the client’s WhatsApp or email request here. Do not paste passwords or sensitive personal data."
          className="relative z-10 block min-h-[220px] w-full resize-y rounded-2xl border border-line bg-transparent px-4 py-3 font-sans text-base leading-7 text-transparent caret-ink placeholder:text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30"
        />
      </div>
      {active ? (
        <Card className="border-unclear/40 bg-unclear/5 p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-unclear">Why this is unclear</p>
          <p className="mt-1 font-medium">“{active.phrase}”</p>
          <p className="mt-1 text-sm text-muted">{active.reason}</p>
          <p className="mt-2 text-sm">
            <span className="font-medium">Suggested question: </span>
            {active.question}
          </p>
          <p className="mt-2 text-xs text-muted">Interpretations stay suggestions until the client confirms one.</p>
        </Card>
      ) : matches.length > 0 ? (
        <p className="text-xs text-muted">Amber underlines are vague words. Click one to see why it is unclear. Your text is never changed.</p>
      ) : null}
    </div>
  );
}
