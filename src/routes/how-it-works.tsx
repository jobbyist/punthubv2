import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { motion } from "motion/react";
import { ArrowRight, Check } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";

import { AppShell, PageHeading } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Em } from "@/components/em";
import { RgNotice } from "@/components/rg-notice";
import { headT } from "@/lib/i18n/head";
import { useArenaSportNames } from "@/components/updates/arena-sport-names";
import { openArenaExtras, openArenaSports } from "@/lib/fantasy-access";
import { openMarketFeatures } from "@/lib/market/api";
import {
  GUIDE_GROUPS,
  GUIDE_SLUG,
  GUIDE_TOOLKIT,
  GUIDE_VIDEO_POSTER,
  GUIDE_VIDEO_URL,
  guideShows,
} from "@/lib/puntr-guide";

export const Route = createFileRoute("/how-it-works")({
  loader: async () => {
    const [arena, extras, market] = await Promise.all([
      openArenaSports(),
      openArenaExtras(),
      openMarketFeatures(),
    ]);
    return { arena, extras, market };
  },
  head: ({ match }) => {
    const t = headT(match.context.locale, "howitworks");
    return {
      links: [{ rel: "canonical", href: "https://puntr.co.za/how-it-works" }],
      meta: [
        { title: t("meta.title") },
        { name: "description", content: t("meta.description") },
        { property: "og:title", content: t("meta.ogTitle") },
        { property: "og:description", content: t("meta.ogDescription") },
      ],
    };
  },
  component: HowItWorks,
});

const STEPS = ["s1", "s2", "s3", "s4"] as const;
const MARKETS = ["m1", "m2", "m3", "m4"] as const;
const RULES = ["r1", "r2", "r3", "r4", "r5", "r6", "r7", "r8"] as const;

function HowItWorks() {
  const navigate = useNavigate();
  const { t } = useTranslation("howitworks");
  const { arena, extras, market } = Route.useLoaderData();
  const sports = useArenaSportNames(arena);
  const { t: tc } = useTranslation("common");

  return (
    <AppShell>
      <PageHeading art="route" title={t("title")} subtitle={tc("brand.tagline")} />
      <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-muted-foreground">
        <Trans t={t} i18nKey="intro" components={{ 1: <Em /> }} />
      </p>

      <ol className="relative mt-8 space-y-4 border-l border-border pl-6 sm:pl-8">
        {STEPS.map((k, i) => (
          <motion.li
            key={k}
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: 0.4 }}
            className="relative"
          >
            <span className="absolute -left-[34px] grid size-7 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground tnum sm:-left-[42px]">
              {i + 1}
            </span>
            <div className="card-surface p-5">
              <h2 className="text-xl">{t(`steps.${k}.title`)}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                <Trans t={t} i18nKey={`steps.${k}.body`} components={{ 1: <Em /> }} />
              </p>
              <ul className="mt-3 space-y-1.5">
                {(["b1", "b2"] as const).map((b) => (
                  <li key={b} className="flex items-center gap-2 text-sm">
                    <Check className="size-4 shrink-0 text-primary" /> {t(`steps.${k}.${b}`)}
                  </li>
                ))}
              </ul>
            </div>
          </motion.li>
        ))}
      </ol>

      <section
        id="toolkit"
        className="card-surface mt-8 scroll-mt-24 p-6"
        aria-labelledby="toolkit-title"
      >
        <h2 id="toolkit-title" className="text-2xl">
          {t("toolkit.title")}
        </h2>
        <p className="mt-1.5 text-sm text-muted-foreground">{t("toolkit.lead")}</p>

        <figure className="mt-5">
          <video
            className="block aspect-video w-full rounded-2xl border border-border bg-black"
            src={GUIDE_VIDEO_URL}
            poster={GUIDE_VIDEO_POSTER}
            controls
            playsInline
            preload="none"
            aria-label={t("toolkit.videoTitle")}
          >
            <a href={GUIDE_VIDEO_URL}>{t("toolkit.videoTitle")}</a>
          </video>
          <figcaption className="mt-2 text-xs text-muted-foreground">
            {t("toolkit.videoNote")}
          </figcaption>
        </figure>

        {GUIDE_GROUPS.map((group) => (
          <div key={group} className="mt-7">
            <h3 className="text-lg">{t(`toolkit.group.${group}`)}</h3>
            <ul className="mt-3 grid gap-3 sm:grid-cols-2">
              {GUIDE_TOOLKIT.filter(
                (item) => item.group === group && guideShows(item.key, arena, extras, market),
              ).map((item) => (
                <li key={item.key}>
                  <Link
                    to={item.to as never}
                    className="group flex h-full items-start gap-3 rounded-2xl bg-muted/60 p-4 transition-colors hover:bg-primary-soft"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block font-display text-base font-extrabold leading-snug">
                        {t(`toolkit.items.${item.key}.title`)}
                      </span>
                      <span className="mt-1 block text-sm leading-relaxed text-muted-foreground">
                        {t(`toolkit.items.${item.key}.body`, { sports })}
                      </span>
                    </span>
                    <ArrowRight
                      className="mt-1 size-4 shrink-0 text-primary transition-transform group-hover:translate-x-0.5"
                      aria-hidden
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}

        <Button asChild variant="outline" className="mt-6">
          <Link to="/newsroom/$slug" params={{ slug: GUIDE_SLUG }}>
            {t("toolkit.guideCta")} <ArrowRight className="size-4" />
          </Link>
        </Button>
      </section>

      <section
        id="grading"
        className="card-surface mt-8 scroll-mt-24 p-6"
        aria-labelledby="grading-title"
      >
        <h2 id="grading-title" className="text-2xl">
          {t("grading.title")}
        </h2>

        <h3 className="mt-5 text-sm font-semibold text-muted-foreground">{t("grading.markets")}</h3>
        <ul className="mt-2 divide-y divide-border overflow-hidden rounded-2xl border border-border">
          {MARKETS.map((m) => (
            <li
              key={m}
              className="flex flex-col gap-x-3 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between"
            >
              <span className="font-semibold">{t(`grading.market.${m}.name`)}</span>
              <span className="text-muted-foreground">{t(`grading.market.${m}.scope`)}</span>
            </li>
          ))}
        </ul>

        <h3 className="mt-5 text-sm font-semibold text-muted-foreground">{t("grading.rules")}</h3>
        <ul className="mt-2 space-y-2">
          {RULES.map((r) => (
            <li key={r} className="flex items-start gap-2 text-sm leading-relaxed">
              <Check className="mt-0.5 size-4 shrink-0 text-primary" /> {t(`grading.rule.${r}`)}
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-2xl puntr-reveal card-surface mt-6 flex flex-wrap items-center gap-4 bg-primary-soft/50 p-5">
        <div className="min-w-[min(100%,14rem)] flex-1">
          <h3 className="text-lg">{t("cta.title")}</h3>
          <RgNotice variant="compact" className="mt-1" />
        </div>
        <Button asChild variant="outline">
          <Link to="/roadmap">{t("cta.next")}</Link>
        </Button>
        <Button onClick={() => navigate({ to: "/join" })}>{tc("cta.getStarted")}</Button>
      </section>
    </AppShell>
  );
}
