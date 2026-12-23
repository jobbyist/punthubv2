import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, CircleDot, ShieldCheck, Swords, Trophy, Users } from "lucide-react";
import { useTranslation } from "react-i18next";

import { AppShell } from "@/components/layout/app-shell";
import { FantasyLeagueEntry } from "@/components/fantasy-arena/fantasy-league-entry";
import { RequireMember } from "@/components/account-gate";
import { FeatureHero } from "@/components/feature/feature-hero";
import { FeatureLogo } from "@/components/feature/feature-logo";
import { NotifyMeButton } from "@/components/notify-me-button";
import { RgNotice } from "@/components/rg-notice";
import { Button } from "@/components/ui/button";
import { headT } from "@/lib/i18n/head";

const SPORTS = [
  { key: "soccer", code: "01", Icon: CircleDot },
  { key: "rugby", code: "02", Icon: ShieldCheck },
  { key: "basketball", code: "03", Icon: Trophy },
] as const;

export const Route = createFileRoute("/fantasy-arena")({
  head: ({ match }) => {
    const t = headT(match.context.locale, "fantasy-arena");
    return {
      meta: [
        { title: t("meta.title") },
        { name: "description", content: t("meta.description") },
        { property: "og:title", content: t("meta.title") },
        { property: "og:description", content: t("meta.ogDescription") },
        { name: "robots", content: "noindex, nofollow" },
      ],
    };
  },
  component: FantasyArenaPage,
});

function FantasyArenaPage() {
  const { t } = useTranslation("fantasy-arena");

  return (
    <RequireMember>
      {() => (
        <AppShell>
          <div className="mx-auto max-w-5xl space-y-8">
            <FeatureHero
              logo={<FeatureLogo Icon={Trophy} lead="Fantasy " accent="Arena" onInk />}
              badge={
                <span className="rounded-full border border-primary/40 bg-primary/10 px-3 py-1 text-xs font-extrabold text-primary">
                  {t("badge")}
                </span>
              }
              title={t("hero.title")}
              lead={t("hero.lead")}
              actions={
                <>
                  <NotifyMeButton
                    feature="fantasy_arena"
                    ctaLabel={t("hero.notify")}
                    doneLabel={t("hero.notified")}
                    className="bg-[#16A34A] text-white hover:bg-[#15803D] disabled:bg-[#16A34A]/70 disabled:text-white"
                  />
                  <Button
                    asChild
                    size="lg"
                    variant="outline"
                    className="border-white/25 bg-transparent text-white hover:border-white/50 hover:bg-white/10 hover:text-white"
                  >
                    <Link to="/leagues">
                      {t("hero.leagues")}
                      <ArrowUpRight className="ml-2 size-4" aria-hidden />
                    </Link>
                  </Button>
                </>
              }
            />

            <p className="-mt-5 text-xs leading-5 text-muted-foreground">{t("hero.note")}</p>

            <FantasyLeagueEntry />

            <section aria-labelledby="fantasy-sports-title">
              <div className="mb-4 flex items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-extrabold text-primary">{t("sports.eyebrow")}</p>
                  <h2
                    id="fantasy-sports-title"
                    className="mt-1 text-2xl font-black tracking-tight sm:text-3xl"
                  >
                    {t("sports.title")}
                  </h2>
                </div>
                <span className="hidden text-xs text-muted-foreground sm:block">
                  {t("sports.caption")}
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                {SPORTS.map(({ key, code, Icon }) => (
                  <article
                    key={key}
                    className="card-surface group relative overflow-hidden p-5 sm:p-6"
                  >
                    <span className="absolute right-4 top-3 text-4xl font-black tracking-tighter text-foreground/[0.06]">
                      {code}
                    </span>
                    <Icon className="size-5 text-primary" aria-hidden />
                    <h3 className="mt-4 text-xl font-extrabold">{t(`sports.${key}.name`)}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {t(`sports.${key}.format`)}
                    </p>
                    <p className="mt-4 text-xs leading-5 text-muted-foreground">
                      {t("sports.original")}
                    </p>
                  </article>
                ))}
              </div>
            </section>

            <section className="grid gap-3 md:grid-cols-2" aria-label={t("pillars.label")}>
              <article className="card-surface p-5 sm:p-6">
                <div className="flex size-10 items-center justify-center rounded-xl border border-primary/30 bg-primary/10 text-primary">
                  <Users className="size-5" aria-hidden />
                </div>
                <h3 className="mt-4 text-lg font-extrabold">{t("pillars.leagues.title")}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  {t("pillars.leagues.body")}
                </p>
              </article>
              <article className="card-surface p-5 sm:p-6">
                <div className="flex size-10 items-center justify-center rounded-xl border border-primary/30 bg-primary/10 text-primary">
                  <Swords className="size-5" aria-hidden />
                </div>
                <h3 className="mt-4 text-lg font-extrabold">{t("pillars.competition.title")}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  {t("pillars.competition.body")}
                </p>
              </article>
              <article className="card-surface p-5 sm:p-6">
                <div className="flex size-10 items-center justify-center rounded-xl border border-primary/30 bg-primary/10 text-primary">
                  <Trophy className="size-5" aria-hidden />
                </div>
                <h3 className="mt-4 text-lg font-extrabold">{t("pillars.points.title")}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  {t("pillars.points.body")}
                </p>
              </article>
              <article className="card-surface p-5 sm:p-6">
                <div className="flex size-10 items-center justify-center rounded-xl border border-primary/30 bg-primary/10 text-primary">
                  <ShieldCheck className="size-5" aria-hidden />
                </div>
                <h3 className="mt-4 text-lg font-extrabold">{t("pillars.integrity.title")}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  {t("pillars.integrity.body")}
                </p>
              </article>
            </section>

            <section className="rounded-2xl border border-primary/25 bg-card p-5 sm:p-7">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-extrabold text-primary">{t("closing.eyebrow")}</p>
                  <h2 className="mt-1 text-2xl font-black">{t("closing.title")}</h2>
                  <p className="mt-2 max-w-xl text-sm text-muted-foreground">{t("closing.body")}</p>
                </div>
                <NotifyMeButton
                  feature="fantasy_arena"
                  ctaLabel={t("hero.notify")}
                  doneLabel={t("hero.notified")}
                />
              </div>
            </section>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5 text-xs text-muted-foreground">
              <span>{t("footer.status")}</span>
              <Link
                to="/support"
                className="font-semibold text-foreground underline-offset-4 hover:underline"
              >
                {t("footer.support")}
              </Link>
            </div>
            <RgNotice variant="compact" />
          </div>
        </AppShell>
      )}
    </RequireMember>
  );
}
