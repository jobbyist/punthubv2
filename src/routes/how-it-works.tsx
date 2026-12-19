import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { motion } from "motion/react";
import { ArrowRight, Check } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";

import { AppShell, PageHeading } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Em } from "@/components/em";
import { RgNotice } from "@/components/rg-notice";
import { headT } from "@/lib/i18n/head";
import { GUIDE_SLUG, GUIDE_TOOLKIT, GUIDE_VIDEO_POSTER, GUIDE_VIDEO_URL } from "@/lib/puntr-guide";

export const Route = createFileRoute("/how-it-works")({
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
const MARKETS = ["m1", "m2", "m3", "m4", "m5"] as const;
const RULES = ["r1", "r2", "r3", "r4", "r5", "r6"] as const;

function HowItWorks() {
  const navigate = useNavigate();
  const { t } = useTranslation("howitworks");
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
                    <Check className="size-4 text-primary" /> {t(`steps.${k}.${b}`)}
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
            className="block aspect-video w-full border border-border bg-black"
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

        <ul className="mt-6 grid gap-3 sm:grid-cols-2">
          {GUIDE_TOOLKIT.map((item) => (
            <li key={item.key} className="flex flex-col border border-border p-4">
              <h3 className="text-base font-bold">{t(`toolkit.items.${item.key}.title`)}</h3>
              <p className="mt-1 flex-1 text-sm leading-relaxed text-muted-foreground">
                {t(`toolkit.items.${item.key}.body`)}
              </p>
              <Link
                to={item.to}
                className="mt-2 text-sm font-semibold text-primary hover:underline"
              >
                {t("toolkit.open")} {t(`toolkit.items.${item.key}.title`)}
              </Link>
            </li>
          ))}
        </ul>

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

        <h3 className="mt-5 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          {t("grading.markets")}
        </h3>
        <ul className="mt-2 divide-y divide-border border border-border">
          {MARKETS.map((m) => (
            <li key={m} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
              <span className="font-medium">{t(`grading.market.${m}.name`)}</span>
              <span className="text-muted-foreground">{t(`grading.market.${m}.scope`)}</span>
            </li>
          ))}
        </ul>

        <h3 className="mt-5 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          {t("grading.rules")}
        </h3>
        <ul className="mt-2 space-y-2">
          {RULES.map((r) => (
            <li key={r} className="flex items-start gap-2 text-sm leading-relaxed">
              <Check className="mt-0.5 size-4 shrink-0 text-primary" /> {t(`grading.rule.${r}`)}
            </li>
          ))}
        </ul>
      </section>

      <section className="puntr-reveal card-surface mt-6 flex flex-wrap items-center gap-4 bg-primary-soft/50 p-5">
        <div className="min-w-0 flex-1">
          <h3 className="text-lg">{t("cta.title")}</h3>
          <RgNotice variant="compact" className="mt-1" />
        </div>
        <Button onClick={() => navigate({ to: "/join" })}>{tc("cta.getStarted")}</Button>
      </section>
    </AppShell>
  );
}
