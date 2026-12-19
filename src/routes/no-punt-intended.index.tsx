import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { NpiForm } from "@/components/growth/npi-form";
import { AppShell } from "@/components/layout/app-shell";
import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import { headT } from "@/lib/i18n/head";
import { NPI_PILLARS, NPI_VOL1_AT } from "@/lib/npi";
import { fetchLiveIssues } from "@/lib/npi-magazine";
import { NpiSubscribe } from "@/components/npi/npi-subscribe";
import { trackEvent } from "@/lib/analytics";

export const Route = createFileRoute("/no-punt-intended/")({
  loader: async () => ({ issues: await fetchLiveIssues(60).catch(() => []) }),
  head: ({ match }) => {
    const t = headT(match.context.locale, "common");
    return {
      links: [{ rel: "canonical", href: "https://puntr.co.za/no-punt-intended" }],
      meta: [
        { title: t("npi.page.meta.title") },
        { name: "description", content: t("npi.page.meta.description") },
      ],
    };
  },
  component: NoPuntIntendedPage,
});

function NoPuntIntendedPage() {
  const { t } = useTranslation("common");
  const { user } = useSession();
  const { issues } = Route.useLoaderData();
  const latest = issues[0];
  // Decided after mount so the server and first client render match.
  const [out, setOut] = useState(false);
  useEffect(() => setOut(Date.now() >= NPI_VOL1_AT), []);

  return (
    <AppShell>
      <div className="mx-auto max-w-[1000px] py-4 sm:py-8">
        <section className="grid gap-8 bg-ink p-6 text-ink-foreground sm:p-10 md:grid-cols-[1fr_280px] md:items-center">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
              {t("npi.eyebrow")}
            </p>
            <h1 className="mt-4 font-display text-5xl font-extrabold uppercase leading-[0.95] sm:text-7xl">
              No
              <br />
              Punt
              <br />
              Intended
              <span aria-hidden className="ml-1.5 inline-block size-3.5 bg-primary sm:size-5" />
            </h1>
            <p className="mt-6 max-w-md text-lg font-bold">{t("npi.headline")}</p>
            <p className="mt-2 max-w-md text-sm leading-relaxed opacity-80">{t("npi.page.lead")}</p>
          </div>
          <figure className="mx-auto w-full max-w-[260px]">
            <video
              controls
              playsInline
              preload="none"
              poster="/npi/npi-poster-9x16.jpg"
              aria-label={t("npi.page.videoLabel")}
              className="aspect-[9/16] w-full bg-black"
            >
              <source src="/npi/npi-teaser-9x16.mp4" type="video/mp4" />
            </video>
            <figcaption className="mt-2 text-xs opacity-70">
              {t("npi.page.videoCaption")}
            </figcaption>
          </figure>
        </section>

        <section className="mt-6 grid gap-6 border border-border bg-card p-6 sm:p-8 md:grid-cols-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
              {t("npi.page.vol1.label")}
            </p>
            <h2 className="mt-2 text-2xl font-extrabold leading-tight">
              {t("npi.page.vol1.title")}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              {t("npi.page.vol1.body")}
            </p>
          </div>
          <div className="space-y-3">
            {latest ? (
              <>
                <p className="text-base font-bold">{t("npi.page.out.title")}</p>
                <p className="text-sm text-muted-foreground">{t("npi.page.out.body")}</p>
                <Button asChild className="rounded-none">
                  <Link to="/no-punt-intended/$slug" params={{ slug: latest.slug }}>
                    {t("npi.mag.archive.read", { volume: latest.volume })}{" "}
                    <ArrowRight className="size-4" />
                  </Link>
                </Button>
              </>
            ) : out ? (
              <>
                <p className="text-base font-bold">{t("npi.mag.missing.title")}</p>
                <p className="text-sm text-muted-foreground">{t("npi.mag.missing.body")}</p>
              </>
            ) : (
              <>
                <p className="text-base font-bold">{t("npi.page.form.title")}</p>
                <p className="text-sm text-muted-foreground">{t("npi.body")}</p>
                <NpiForm
                  source="landing"
                  initialEmail={user?.email ?? ""}
                  authenticated={Boolean(user)}
                />
              </>
            )}
          </div>
        </section>

        {issues.length > 0 && (
          <section className="mt-6" aria-labelledby="npi-archive">
            <h2 id="npi-archive" className="text-xl font-extrabold">
              {t("npi.mag.archive.title")}
            </h2>
            <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {issues.map((i) => (
                <li key={i.id}>
                  <Link
                    to="/no-punt-intended/$slug"
                    params={{ slug: i.slug }}
                    onClick={() => trackEvent("npi_archive_clicked", { slug: i.slug })}
                    className="group block border border-border bg-card hover:border-primary"
                  >
                    <img
                      src={i.cover}
                      alt={i.coverAlt}
                      width={1200}
                      height={1600}
                      loading="lazy"
                      className="aspect-[3/4] w-full object-cover"
                    />
                    <div className="p-4">
                      <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
                        {t("npi.mag.volume", { volume: i.volume })} · {i.pillar}
                      </p>
                      <p className="mt-1 text-lg font-extrabold group-hover:text-primary">
                        {i.title}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {latest && <NpiSubscribe slug={null} source="landing" className="mt-6" />}

        <section className="mt-6" aria-labelledby="npi-pillars">
          <h2 id="npi-pillars" className="text-xl font-extrabold">
            {t("npi.page.pillarsTitle")}
          </h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {NPI_PILLARS.map((key) => (
              <li key={key} className="card-surface p-4">
                <h3 className="text-base font-bold">{t(`npi.page.pillars.${key}.title`)}</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {t(`npi.page.pillars.${key}.body`)}
                </p>
              </li>
            ))}
          </ul>
        </section>

        <p className="mt-6 text-xs leading-relaxed text-muted-foreground">{t("npi.page.fine")}</p>
      </div>
    </AppShell>
  );
}
