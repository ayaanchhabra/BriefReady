import { Button } from "./Button";

export function ErrorState({ title, body, onRetry }: { title: string; body: string; onRetry?: () => void }) {
  return (
    <div className="rounded-xl border border-[var(--danger)]/30 bg-[var(--danger)]/5 p-6">
      <h3 className="font-medium text-[var(--danger)]">{title}</h3>
      <p className="mt-1 text-sm text-muted">{body}</p>
      {onRetry ? (
        <Button className="mt-3" variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      ) : null}
    </div>
  );
}
