import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { BringPoolButton, BringPoolSheet } from "@/components/leagues/bring-pool";
import { AppShell, PageHeading } from "@/components/layout/app-shell";
import { RgNotice } from "@/components/rg-notice";
import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import { trackEvent } from "@/lib/analytics";
import { headT } from "@/lib/i18n/head";

/** Public page for groups that already run a prediction pool somewhere else. Names no rival (owner decision). */
export const Route = createFileRoute("/pools")({
  validateSearch: (search: Record<string, unknown>): { start?: 1 } =>
    search["start"] === 1 || search["start"] === "1" ? { start: 1 } : {},
  head: ({ match }) => {
    const t = headT(match.context.locale, "pools");
    return {
      links: [{ rel: "canonical", href: "https://puntr.co.za/pools" }],
      meta: [
        { title: t("meta.title") },
        { name: "description", content: t("meta.description") },
        { property: "og:title", content: t("meta.title") },
        { property: "og:description", content: t("meta.description") },
      ],
    };
  },
  component: PoolsPage,
});

const STEPS = ["s1", "s2", "s3", "s4"] as const;
const WHY = ["proof", "table", "free", "football"] as const;
const FAQ = ["keep", "points", "size", "contacts"] as const;

function PoolsPage() {
  const { t } = useTranslation("pools");
  const { t: tl } = useTranslation("leagues");
  const { user } = useSession();
  const { start } = Route.useSearch();
  const [open, setOpen] = useState(false);

  // Back from sign-up with ?start=1: open the sheet once, so the captain carries on where they left off.
  useEffect(() => {
    if (start && user) {
      trackEvent("pool_move_opened", { surface: "pools_after_signup" });
      setOpen(true);
    }
  }, [start, user]);

  return (
    <AppShell>
      <PageHeading art="podium" title={t("hero.title")} subtitle={t("hero.body")} />

      <section className="card-surface mb-8 flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
        <p className="text-[10px] font-bold uppercase tracking-[.22em] text-primary">
          {t("kicker")}
        </p>
        <BringPoolButton surface="pools_page" size="lg">
          {user ? t("hero.cta") : t("hero.ctaSignedOut")}
        </BringPoolButton>
      </section>

      <section className="card-surface mb-8 p-5 sm:p-6" aria-labelledby="pools-how">
        <h2 id="pools-how" className="text-lg">
          {t("steps.title")}
        </h2>
        <ol className="mt-4 grid gap-3 sm:grid-cols-2">
          {STEPS.map((k, i) => (
            <li key={k} className="flex gap-3 text-sm text-muted-foreground">
              <span className="grid size-7 shrink-0 place-items-center bg-primary text-xs font-bold text-primary-foreground">
                {i + 1}
              </span>
              <span>{t(`steps.${k}`)}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="mb-8" aria-labelledby="pools-why">
        <h2 id="pools-why" className="mb-3 text-lg">
          {t("why.title")}
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {WHY.map((k) => (
            <li key={k} className="card-surface p-4 text-sm text-muted-foreground">
              {t(`why.${k}`)}
            </li>
          ))}
        </ul>
      </section>

      <section className="card-surface mb-8 p-5 sm:p-6" aria-labelledby="pools-faq">
        <h2 id="pools-faq" className="text-lg">
          {t("faq.title")}
        </h2>
        <dl className="mt-4 space-y-4">
          {FAQ.map((k) => (
            <div key={k}>
              <dt className="font-semibold">{t(`faq.${k}Q`)}</dt>
              <dd className="mt-1 text-sm text-muted-foreground">{t(`faq.${k}A`)}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-6 flex flex-wrap gap-3">
          <BringPoolButton surface="pools_faq">
            {user ? t("hero.cta") : t("hero.ctaSignedOut")}
          </BringPoolButton>
          <Button asChild variant="outline">
            <Link to="/leagues">{tl("title")}</Link>
          </Button>
        </div>
      </section>

      {user && <BringPoolSheet open={open} onOpenChange={setOpen} surface="pools_after_signup" />}
      <RgNotice className="mt-8" />
    </AppShell>
  );
}
