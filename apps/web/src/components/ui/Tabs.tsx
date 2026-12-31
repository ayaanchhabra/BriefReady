export function Tabs({
  tabs,
  value,
  onChange,
}: {
  tabs: { id: string; label: string }[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <div role="tablist" className="flex gap-1 rounded-xl bg-line/60 p-1">
      {tabs.map((tab) => {
        const selected = tab.id === value;
        return (
          <button
            key={tab.id}
            role="tab"
            aria-selected={selected}
            className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium ${selected ? "bg-[var(--card)] text-ink shadow-sm" : "text-muted hover:text-ink"}`}
            onClick={() => onChange(tab.id)}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
