import type { HTMLAttributes } from "react";

type Tone = "neutral" | "confirmed" | "unclear" | "missing" | "accent";

const tones: Record<Tone, string> = {
  neutral: "bg-line text-ink",
  confirmed: "bg-confirmed/15 text-confirmed",
  unclear: "bg-unclear/15 text-unclear",
  missing: "bg-missing/15 text-missing",
  accent: "bg-accent/15 text-accent",
};

export function Badge({
  tone = "neutral",
  className = "",
  ...props
}: HTMLAttributes<HTMLSpanElement> & { tone?: Tone }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${tones[tone]} ${className}`}
      {...props}
    />
  );
}
