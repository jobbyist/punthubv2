import type { ComponentType, ReactNode } from "react";

import { cn } from "@/lib/utils";

export type FeatureStep = {
  key: string;
  Icon: ComponentType<{ className?: string }>;
  label: string;
};

/**
 * One shell for the homepage feature cards (PUNT AI, PuntPicks, PuntPoints), so the three share proportions,
 * hierarchy and motion: brand mark, one-line promise, short body, three "how it works" chips, then a single
 * primary action. Hover lift only where the visitor allows motion.
 */
export function FeatureCard({
  logo,
  badge,
  title,
  body,
  steps,
  primary,
  secondary,
  note,
  aside,
  ariaLabel,
  className,
}: {
  logo: ReactNode;
  badge?: ReactNode | undefined;
  title: string;
  body: string;
  steps: FeatureStep[];
  primary: ReactNode;
  secondary?: ReactNode | undefined;
  note?: string | undefined;
  /** Optional personal line for members (for example their PuntPoints balance). */
  aside?: ReactNode | undefined;
  ariaLabel: string;
  className?: string | undefined;
}) {
  return (
    <section
      aria-label={ariaLabel}
      className={cn(
        "group relative flex h-full min-h-[300px] flex-col overflow-hidden rounded-2xl border border-border bg-card p-5 shadow-sm transition-[border-color,box-shadow,transform] duration-300 hover:border-primary/50 hover:shadow-[0_18px_45px_-24px_rgba(22,163,74,0.45)] focus-within:border-primary/60 motion-safe:hover:-translate-y-0.5 sm:p-6",
        className,
      )}
    >
      {/* Brand accent: a thin green rule and a soft glow, never more than that. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-primary/0 via-primary to-primary/0 opacity-70"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-12 -top-12 size-40 rounded-full bg-primary/10 blur-3xl transition-colors group-hover:bg-primary/15"
      />
      <div className="relative flex min-h-8 items-center justify-between gap-3">
        {logo}
        {badge}
      </div>
      <h3 className="relative mt-5 font-display text-xl font-extrabold leading-tight tracking-tight">
        {title}
      </h3>
      <p className="relative mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
      {aside && <div className="relative mt-3">{aside}</div>}
      {/* Steps and actions sit at the bottom, so they line up across cards whatever the body length. */}
      <div className="relative mt-auto pt-5">
        <ul className="grid grid-cols-3 gap-2">
          {steps.map(({ key, Icon, label }) => (
            <li key={key} className="min-w-0 rounded-lg border border-border bg-muted/40 p-2.5">
              <Icon className="size-4 text-primary" aria-hidden="true" />
              <span className="mt-2 block text-[11px] font-bold leading-tight">{label}</span>
            </li>
          ))}
        </ul>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <div className="flex flex-wrap gap-2">
            {primary}
            {secondary}
          </div>
          {note && <span className="text-[11px] text-muted-foreground">{note}</span>}
        </div>
      </div>
    </section>
  );
}

/** Primary action style shared by the feature cards (works on links and buttons). */
export const featurePrimaryClass =
  "inline-flex min-h-10 items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

export const featureSecondaryClass =
  "inline-flex min-h-10 items-center rounded-lg border border-border px-4 py-2.5 text-sm font-semibold transition-colors hover:border-primary/50 hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

export const featureBadgeClass =
  "rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-primary";
