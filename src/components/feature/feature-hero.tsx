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
      className={cn(
        "relative isolate mb-8 overflow-hidden rounded-2xl bg-ink text-ink-foreground shadow-lift",
        className,
      )}
    >
      <div
        className="absolute inset-0 -z-10 opacity-60"
        style={{
          background:
            "radial-gradient(ellipse at 100% 0%, color-mix(in oklch, var(--color-primary) 30%, transparent), transparent 55%)",
        }}
        aria-hidden="true"
      />
      <div
        className={cn(
          "grid gap-8 p-5 sm:p-8",
          aside ? "lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-center" : undefined,
        )}
      >
        <div className="min-w-0 space-y-5 puntr-rise">
          <div className="flex flex-wrap items-center gap-3">
            {logo}
            {badge}
          </div>
          <h1 className="max-w-[22ch] text-[30px] font-extrabold leading-[1.05] tracking-tight text-ink-foreground sm:text-[42px]">
            {title}
          </h1>
          <p className="max-w-xl text-sm leading-relaxed text-ink-foreground/75 sm:text-base">{lead}</p>
          {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
          {facts && facts.length > 0 && (
            <dl
              className={cn(
                "grid gap-px overflow-hidden rounded-xl border border-white/10 bg-white/10",
                facts.length >= 3 ? "grid-cols-3" : "grid-cols-2",
              )}
            >
              {facts.map((f) => (
                <div key={f.key} className="bg-ink px-3 py-3 sm:px-4">
                  <dt className="sr-only">{f.label}</dt>
                  <dd className="font-display text-base font-extrabold leading-tight sm:text-xl">{f.value}</dd>
                  <dd className="mt-1 text-[11px] leading-snug text-ink-foreground/65 sm:text-xs" aria-hidden="true">
                    {f.label}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </div>
        {aside && <div className="min-w-0">{aside}</div>}
      </div>
      <span className="absolute inset-x-0 bottom-0 h-1 bg-primary" aria-hidden="true" />
    </section>
  );
}

/** Primary and secondary action classes for links inside `FeatureHero`. */
export const featureHeroPrimary =
  "inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
export const featureHeroSecondary =
  "inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/20 px-5 text-sm font-semibold text-ink-foreground transition-colors hover:border-white/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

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
      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">{eyebrow}</p>
      <h2 id={id} className="mt-1 text-xl sm:text-2xl">
        {title}
      </h2>
    </div>
  );
}
