import type { Message, Requirement } from "@briefready/shared";

function escape(s: string) {
  return s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

export function HighlightedSource({
  message,
  requirements,
  activeId,
  onSelect,
  onOpen,
}: {
  message: Message;
  requirements: Requirement[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onOpen: (id: string) => void;
}) {
  const spans = requirements
    .filter((r) => r.messageId === message.id && r.quote && r.start != null && r.end != null)
    .map((r) => ({ id: r.id, start: r.start as number, end: r.end as number, status: r.status }))
    .sort((a, b) => a.start - b.start);

  // Two phrases can share words. The selected one is drawn first, so it is always visible.
  const active = spans.find((s) => s.id === activeId);
  const drawn = active ? spans.filter((s) => s === active || s.end <= active.start || s.start >= active.end) : spans;

  const nodes: { html: string; id?: string; status?: string }[] = [];
  let cursor = 0;
  for (const span of drawn) {
    if (span.start < cursor) continue;
    if (span.start > cursor) nodes.push({ html: escape(message.text.slice(cursor, span.start)) });
    nodes.push({
      html: escape(message.text.slice(span.start, span.end)),
      id: span.id,
      status: span.status,
    });
    cursor = span.end;
  }
  if (cursor < message.text.length) nodes.push({ html: escape(message.text.slice(cursor)) });

  return (
    <p className="whitespace-pre-wrap break-words font-sans text-[15px] leading-7">
      {nodes.map((n, i) =>
        n.id ? (
          <button
            key={`${n.id}-${i}`}
            type="button"
            className={`evidence-mark ${n.status === "unclear" ? "is-unclear" : ""} ${activeId === n.id ? "is-active" : ""}`}
            onClick={() => onOpen(n.id!)}
            onMouseEnter={() => onSelect(n.id!)}
          >
            <span dangerouslySetInnerHTML={{ __html: n.html.replaceAll("\n", "<br/>") }} />
          </button>
        ) : (
          <span key={i} dangerouslySetInnerHTML={{ __html: n.html.replaceAll("\n", "<br/>") }} />
        ),
      )}
    </p>
  );
}
