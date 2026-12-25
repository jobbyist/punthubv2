import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BadgeCheck,
  Ban,
  Gift,
  Scale,
  ShieldCheck,
  Swords,
  Ticket,
  Trophy,
  Wallet,
  Zap,
} from "lucide-react";
import { useTranslation } from "react-i18next";

import {
  FeatureHero,
  FeatureSectionHeading,
  featureHeroPrimary,
  featureHeroSecondary,
} from "@/components/feature/feature-hero";
import { AppShell } from "@/components/layout/app-shell";
import { PuntPointsLogo } from "@/components/rewards/puntpoints-logo";
import { RgNotice } from "@/components/rg-notice";
import { useSession } from "@/components/session";
import { usePoints, useWeekProgress } from "@/hooks/use-points";
import {
  PUNTPOINTS_EARN_KEYS,
  PUNTPOINTS_FACT_KEYS,
  PUNTPOINTS_RULE_KEYS,
  PUNTPOINTS_SPEND_KEYS,
} from "@/lib/feature-pages";
import {
  LOCK_WEEK_CAP,
  nextStreakTarget,
  SCORING_WEEK_CAP,
  type WeekProgress,
} from "@/lib/puntpoints-week";
import { headT } from "@/lib/i18n/head";

export const Route = createFileRoute("/puntpoints")({
  head: ({ match }) => {
    const t = headT(match.context.locale, "pages");
    return {
      links: [{ rel: "canonical", href: "https://puntr.co.za/puntpoints" }],
      meta: [
        { title: t("puntpoints.meta.title") },
        { name: "description", content: t("puntpoints.meta.description") },
      ],
    };
  },
  component: PuntPointsPage,
});

const SPEND_ICONS = {
  ott: Ticket,
  credits: Wallet,
  pro: BadgeCheck,
  tickets: Trophy,
  tipster: Gift,
} as const;
const RULE_ICONS = { cash: Ban, sale: Scale, rank: ShieldCheck, duels: Swords } as const;

/** Lock points and scoring picks against their weekly limits, and the member's current streak. */
function WeekPanel({ week }: { week: WeekProgress | null }) {
  const { t } = useTranslation("pages");
  const next = week ? nextStreakTarget(week.streak) : null;
  const meters = [
    { key: "locks", value: week?.locks ?? 0, max: LOCK_WEEK_CAP },
    { key: "scoring", value: week?.scoring ?? 0, max: SCORING_WEEK_CAP },
  ] as const;
  return (
    <section
      aria-labelledby="pp-week"
      className="mt-6 border-t border-border pt-4"
      aria-busy={week === null}
    >
      <h2 id="pp-week" className="text-xs font-bold text-muted-foreground">
        {t("puntpoints.week.title")}
      </h2>
      <dl className="mt-3 space-y-3 text-sm">
        {meters.map((m) => (
          <div key={m.key}>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-muted-foreground">{t(`puntpoints.week.${m.key}`)}</dt>
              <dd className="tnum font-display font-extrabold">
                {week === null ? "…" : t("puntpoints.week.of", { value: m.value, max: m.max })}
              </dd>
            </div>
            <div
              className="mt-1.5 h-3 overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-label={t(`puntpoints.week.${m.key}`)}
              aria-valuemin={0}
              aria-valuemax={m.max}
              aria-valuenow={m.value}
            >
              <div
                className="h-full rounded-full bg-primary transition-[width] duration-700 ease-out motion-reduce:transition-none"
                style={{ width: `${Math.round((m.value / m.max) * 100)}%` }}
              />
            </div>
          </div>
        ))}
        <div className="flex items-baseline justify-between gap-3 rounded-xl bg-mint px-3 py-2.5 text-mint-ink">
          <dt className="font-semibold">{t("puntpoints.week.streak")}</dt>
          <dd className="tnum font-display font-extrabold">
            {week === null ? "…" : t("puntpoints.week.streakValue", { count: week.streak })}
          </dd>
        </div>
      </dl>
      {week !== null && (
        <p className="mt-2 text-xs text-muted-foreground">
          {next === null ? t("puntpoints.week.top") : t(`puntpoints.week.next${next}`)}
        </p>
      )}
      <p className="mt-1 text-xs text-muted-foreground">{t("puntpoints.week.reset")}</p>
    </section>
  );
}

function PuntPointsPage() {
  const { t } = useTranslation("pages");
  const { profile } = useSession();
  const { enabled, balance } = usePoints();
  const week = useWeekProgress(enabled && !!profile);

  const balancePanel = (
    <div className="rounded-2xl bg-card p-5 text-card-foreground shadow-lift sm:p-6">
      <p className="text-xs font-bold text-muted-foreground">{t("puntpoints.balance.title")}</p>
      {profile ? (
        enabled ? (
          <>
            <p className="tnum mt-2 font-display text-5xl font-extrabold leading-none">
              {balance === null ? "…" : balance.toLocaleString("en-ZA")}
            </p>
            <Link
              to="/rewards"
              className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
            >
              {t("puntpoints.balance.history")} <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <WeekPanel week={week} />
          </>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">{t("puntpoints.balance.off")}</p>
        )
      ) : (
        <>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {t("puntpoints.balance.signedOut")}
          </p>
          <Link
            to="/join"
            className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground hover:bg-primary/90"
          >
            {t("puntpoints.hero.join")} <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </>
      )}
      <ul className="mt-6 space-y-2 border-t border-border pt-4 text-sm">
        {PUNTPOINTS_FACT_KEYS.map((k) => (
          <li key={k} className="flex items-baseline justify-between gap-3">
            <span className="text-muted-foreground">{t(`puntpoints.facts.${k}`)}</span>
            <span className="font-display font-extrabold text-primary">
              {t(`puntpoints.facts.${k}Value`)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <AppShell>
      <FeatureHero
        logo={<PuntPointsLogo onInk className="text-2xl sm:text-3xl" />}
        title={t("puntpoints.hero.title")}
        lead={t("puntpoints.hero.lead")}
        actions={
          <>
            <Link to="/rewards" className={featureHeroPrimary}>
              {t("puntpoints.hero.rewards")} <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <a href="#earn" className={featureHeroSecondary}>
              {t("puntpoints.hero.earn")}
            </a>
          </>
        }
        aside={balancePanel}
      />

      <section id="earn" aria-labelledby="pts-earn" className="scroll-mt-24 space-y-4">
        <FeatureSectionHeading
          id="pts-earn"
          eyebrow={t("puntpoints.earn.eyebrow")}
          title={t("puntpoints.earn.title")}
        />
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {PUNTPOINTS_EARN_KEYS.map((k) => (
            <li key={k} className="card-surface relative overflow-hidden p-5">
              <span className="absolute inset-x-0 top-0 h-1 bg-primary" aria-hidden="true" />
              <p className="font-display text-2xl font-extrabold text-primary">
                {t(`puntpoints.earn.items.${k}.value`)}
              </p>
              <h3 className="mt-2 text-base">{t(`puntpoints.earn.items.${k}.title`)}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                {t(`puntpoints.earn.items.${k}.body`)}
              </p>
            </li>
          ))}
        </ul>
        <p className="flex items-start gap-2 text-sm text-muted-foreground">
          <Zap className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
          {t("puntpoints.earn.note")}
        </p>
      </section>

      <section
        aria-labelledby="pts-spend"
        className="mt-10 space-y-4 rounded-2xl bg-surface p-5 sm:p-8"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <FeatureSectionHeading
            id="pts-spend"
            eyebrow={t("puntpoints.spend.eyebrow")}
            title={t("puntpoints.spend.title")}
          />
          <Link
            to="/rewards"
            className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
          >
            {t("puntpoints.spend.all")} <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {PUNTPOINTS_SPEND_KEYS.map((k) => {
            const Icon = SPEND_ICONS[k];
            return (
              <li key={k} className="card-surface p-4">
                <span
                  className="grid size-9 place-items-center rounded-xl bg-ink text-ink-foreground"
                  aria-hidden="true"
                >
                  <Icon className="size-4" />
                </span>
                <p className="mt-3 text-sm font-bold">{t(`puntpoints.spend.items.${k}.title`)}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t(`puntpoints.spend.items.${k}.body`)}
                </p>
              </li>
            );
          })}
        </ul>
        <p className="text-xs text-muted-foreground">{t("puntpoints.spend.fine")}</p>
      </section>

      <section aria-labelledby="pts-rules" className="mt-10">
        <h2 id="pts-rules" className="sr-only">
          {t("puntpoints.rules.title")}
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {PUNTPOINTS_RULE_KEYS.map((k) => {
            const Icon = RULE_ICONS[k];
            return (
              <li key={k} className="flex gap-3 rounded-xl border border-border p-4">
                <Icon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
                <div>
                  <p className="text-sm font-bold">{t(`puntpoints.rules.${k}.title`)}</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    {t(`puntpoints.rules.${k}.body`)}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <RgNotice variant="compact" className="mt-8" />
    </AppShell>
  );
}
