import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export interface FeatureFact {
  key: string;
  value: ReactNode;
  label: ReactNode;
}

/**
 * The shared hero for Puntr's feature pages (PuntPicks, PuntPoints, PUNT AI, Mini-Leagues, Duels, Tipster Support).
 * One pattern everywhere: the feature's own logo on an ink panel, one promise, the main action and a few facts.
 * Rounded corners (owner rule, 19 Dec 2026). Pass the feature logo with `onInk`.
 */
export function FeatureHero({
  logo,
  title,
  lead,
  actions,
  facts,
  aside,
  badge,
  className,
}: {
  logo: ReactNode;
  title: ReactNode;
  lead: ReactNode;
  actions?: ReactNode;
  facts?: FeatureFact[];
  /** Right-hand panel on wide screens (an example, a balance), stacked under the copy on phones. */
  aside?: ReactNode;
  badge?: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn("stage relative isolate mb-6 overflow-hidden rounded-[1.75rem]", className)}
    >
      <PitchLines />
      <div
        className={cn(
          "grid gap-8 p-6 sm:p-10",
          aside ? "lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-center" : undefined,
        )}
      >
        <div className="min-w-0 space-y-5 puntr-rise">
          <div className="flex flex-wrap items-center gap-3">
            {logo}
            {badge}
          </div>
          <h1 className="max-w-[18ch] text-[36px] leading-[1.02] text-ink-foreground sm:text-[56px]">
            {title}
          </h1>
          <p className="max-w-xl text-base leading-relaxed text-pitch-muted sm:text-lg">{lead}</p>
          {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
          {facts && facts.length > 0 && (
            <dl className={cn("grid gap-2", facts.length >= 3 ? "grid-cols-3" : "grid-cols-2")}>
              {facts.map((f) => (
                <div key={f.key} className="rounded-2xl bg-pitch-raised px-3 py-3 sm:px-4">
                  <dt className="sr-only">{f.label}</dt>
                  <dd className="font-display text-base font-extrabold leading-tight sm:text-xl">
                    {f.value}
                  </dd>
                  <dd
                    className="mt-1 text-xs leading-snug text-pitch-muted sm:text-[13px]"
                    aria-hidden="true"
                  >
                    {f.label}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </div>
        {aside && <div className="min-w-0">{aside}</div>}
      </div>
    </section>
  );
}

/** Halfway line and centre circle, off to the right and faded in once. The one backdrop shared by every stage. */
export function PitchLines({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 400 300"
      preserveAspectRatio="xMaxYMid slice"
      className={cn("pointer-events-none puntr-lines absolute inset-0 -z-10 size-full", className)}
      fill="none"
      stroke="var(--pitch-line)"
      strokeWidth="1.5"
      aria-hidden="true"
    >
      <path vectorEffect="non-scaling-stroke" d="M330 0v300" />
      <circle vectorEffect="non-scaling-stroke" cx="330" cy="150" r="82" />
    </svg>
  );
}

/** Primary and secondary action classes for links inside `FeatureHero`. */
export const featureHeroPrimary =
  "inline-flex min-h-13 items-center gap-2 rounded-2xl bg-primary px-6 text-base font-bold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
export const featureHeroSecondary =
  "inline-flex min-h-13 items-center gap-2 rounded-2xl border border-white/25 px-6 text-base font-semibold text-ink-foreground transition-colors hover:border-white/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

/** Numbered section heading used inside feature pages ("Step 1", "How you earn"). */
export function FeatureSectionHeading({
  id,
  eyebrow,
  title,
  className,
}: {
  id?: string;
  eyebrow: ReactNode;
  title: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <p className="text-sm font-semibold text-primary">{eyebrow}</p>
      <h2 id={id} className="mt-1 text-2xl sm:text-[32px] sm:leading-[1.05]">
        {title}
      </h2>
    </div>
  );
}
