/**
 * PUNT AI mark: a square-cornered chat bubble holding a pitch (halfway line, centre circle, centre spot),
 * for "talk football". Brand tokens only. Static copies live in public/brand/punt-ai-*.svg.
 */
export function PuntAiMark({ className = "size-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" focusable="false">
      <path fill="var(--color-primary)" d="M2 2h28v22H13l-7 6v-6H2z" />
      <g fill="none" stroke="#fff" strokeWidth="2">
        <path d="M16 2v22" />
        <circle cx="16" cy="13" r="6.5" />
      </g>
      <path fill="#fff" d="M13 10h6v6h-6z" />
    </svg>
  );
}

/** Mark plus wordmark. `onInk` is for dark surfaces. */
export function PuntAiLogo({
  onInk = false,
  className = "",
}: {
  onInk?: boolean;
  className?: string;
}) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <PuntAiMark className="size-8" />
      <span
        className={`flex items-center gap-1 font-display text-base font-extrabold uppercase tracking-tight ${
          onInk ? "text-ink-foreground" : "text-foreground"
        }`}
      >
        Punt
        <span className="bg-primary px-1 leading-5 text-primary-foreground">AI</span>
      </span>
    </span>
  );
}
