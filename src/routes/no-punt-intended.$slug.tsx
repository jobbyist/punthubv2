import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Download, Headphones } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { AppShell } from "@/components/layout/app-shell";
import { ListenPlayer } from "@/components/npi/listen-player";
import { Inline, NpiBlockView } from "@/components/npi/npi-blocks";
import { NpiComments } from "@/components/npi/npi-comments";
import { NpiReactions, NpiShare } from "@/components/npi/npi-engage";
import { NpiPdfGate } from "@/components/npi/pdf-gate";
import { NpiSubscribe } from "@/components/npi/npi-subscribe";
import { useNpiAnalytics } from "@/components/npi/use-npi-analytics";
import { RgNotice } from "@/components/rg-notice";
import { useSession } from "@/components/session";
import { trackEvent } from "@/lib/analytics";
import { formatDate } from "@/lib/format";
import { headT } from "@/lib/i18n/head";
import { isIssueLive, npiIssuePath, readingMinutes } from "@/lib/npi-issue";
import { fetchIssue, type LoadedIssue } from "@/lib/npi-magazine";
import { cn } from "@/lib/utils";

const SITE = "https://puntr.co.za";

export const Route = createFileRoute("/no-punt-intended/$slug")({
  // Readers get live issues only; a missing issue renders the not-found state below, and an admin's own session can
  // still open a draft or scheduled issue from Admin > NO PUNT INTENDED (client-side, never indexed).
  loader: async ({ params }) => ({ issue: await fetchIssue(params.slug).catch(() => null) }),
  head: ({ match, loaderData }) => {
    const t = headT(match.context.locale, "common");
    const issue = loaderData?.issue;
    if (!issue || !isIssueLive({ status: issue.status, published_at: issue.publishedAt }))
      return {
        meta: [{ title: t("npi.page.meta.title") }, { name: "robots", content: "noindex" }],
      };
    const url = `${SITE}${npiIssuePath(issue.slug)}`;
    const image = `${SITE}${issue.shareImage}`;
    return {
      links: [{ rel: "canonical", href: url }],
      meta: [
        { title: issue.seoTitle },
        { name: "description", content: issue.seoDescription },
        { property: "og:type", content: "article" },
        { property: "og:title", content: `NO PUNT INTENDED. Vol. ${issue.volume}: ${issue.title}` },
        { property: "og:description", content: issue.seoDescription },
        { property: "og:url", content: url },
        { property: "og:image", content: image },
        { property: "og:image:width", content: "1200" },
        { property: "og:image:height", content: "630" },
        {
          property: "og:image:alt",
          content: `NO PUNT INTENDED. Vol. ${issue.volume}: ${issue.title}. ${issue.subtitle}`,
        },
        {
          name: "twitter:image:alt",
          content: `NO PUNT INTENDED. Vol. ${issue.volume}: ${issue.title}`,
        },
        { property: "article:published_time", content: issue.publishedAt },
        { name: "twitter:card", content: "summary_large_image" },
        {
          name: "twitter:title",
          content: `NO PUNT INTENDED. Vol. ${issue.volume}: ${issue.title}`,
        },
        { name: "twitter:description", content: issue.seoDescription },
        { name: "twitter:image", content: image },
      ],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Article",
            headline: `${issue.title}: NO PUNT INTENDED. Vol. ${issue.volume}`,
            description: issue.seoDescription,
            image: [image, `${SITE}${issue.cover}`],
            datePublished: issue.publishedAt,
            author: { "@type": "Organization", name: "Puntr" },
            publisher: { "@type": "Organization", name: "Puntr", url: SITE },
            isPartOf: {
              "@type": "Periodical",
              name: "NO PUNT INTENDED.",
              url: `${SITE}/no-punt-intended`,
            },
            mainEntityOfPage: url,
            isAccessibleForFree: true,
          }),
        },
      ],
    };
  },
  component: IssuePage,
});

function IssuePage() {
  const { issue: loaded } = Route.useLoaderData();
  const { slug } = Route.useParams();
  const { isAdmin } = useSession();
  const [issue, setIssue] = useState<LoadedIssue | null>(loaded);
  const [checked, setChecked] = useState(Boolean(loaded));

  // Admin preview: the server render has no session, so a draft only appears once the browser asks as the admin.
  useEffect(() => {
    if (loaded) {
      setIssue(loaded);
      setChecked(true);
      return;
    }
    let live = true;
    void fetchIssue(slug)
      .catch(() => null)
      .then((found) => {
        if (!live) return;
        setIssue(found);
        setChecked(true);
      });
    return () => {
      live = false;
    };
  }, [loaded, slug, isAdmin]);

  if (!issue) return <AppShell>{checked ? <Missing /> : <div className="h-96" />}</AppShell>;
  return <Magazine issue={issue} />;
}

function Missing() {
  const { t } = useTranslation("common");
  return (
    <div className="mx-auto max-w-xl py-16 text-center">
      <h1 className="text-3xl font-extrabold">{t("npi.mag.missing.title")}</h1>
      <p className="mt-3 text-muted-foreground">{t("npi.mag.missing.body")}</p>
      <Link
        to="/no-punt-intended"
        className="mt-6 inline-flex font-semibold text-primary hover:underline"
      >
        {t("npi.mag.missing.cta")}
      </Link>
    </div>
  );
}

function Magazine({ issue }: { issue: LoadedIssue }) {
  const { t } = useTranslation("common");
  const [reading, setReading] = useState<string | null>(null);
  const live = isIssueLive({ status: issue.status, published_at: issue.publishedAt });
  const url = `${SITE}${npiIssuePath(issue.slug)}`;
  const minutes = readingMinutes(issue);

  const articleRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (live) trackEvent("npi_issue_viewed", { volume: issue.volume, slug: issue.slug });
  }, [issue.volume, issue.slug, live]);
  useNpiAnalytics(
    articleRef,
    issue.slug,
    issue.sections.map((s) => s.id),
    live,
  );

  useEffect(() => {
    if (!reading) return;
    document
      .getElementById(`sec-${reading}`)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [reading]);

  return (
    <AppShell>
      <article ref={articleRef} className="mx-auto max-w-[1100px] pb-10">
        {!live && (
          <p
            role="status"
            className="mt-4 border border-primary bg-primary/10 p-3 text-sm font-semibold"
          >
            {issue.status === "published"
              ? t("npi.mag.preview.scheduled", { date: formatDate(issue.publishedAt) })
              : t("npi.mag.preview.draft")}
          </p>
        )}

        {/* Cover spread */}
        <header className="mt-4 grid gap-0 overflow-hidden rounded-2xl bg-ink text-ink-foreground sm:mt-6 md:grid-cols-[minmax(0,420px)_1fr]">
          <div className="bg-black">
            <img
              src={issue.cover}
              alt={issue.coverAlt}
              width={1200}
              height={1600}
              fetchPriority="high"
              className="mx-auto h-auto w-full max-w-[420px]"
            />
          </div>
          <div className="flex flex-col justify-center p-6 sm:p-10">
            <Link
              to="/no-punt-intended"
              className="text-[11px] font-bold uppercase tracking-[0.18em] text-primary hover:underline"
            >
              {t("npi.mag.masthead")}
            </Link>
            <p className="mt-6 text-xs font-bold uppercase tracking-[0.14em] opacity-75">
              {t("npi.mag.volume", { volume: issue.volume })} · {issue.pillar}
            </p>
            <h1 className="mt-3 font-display text-4xl font-extrabold uppercase leading-[0.98] sm:text-6xl">
              {issue.title}
              <span aria-hidden className="ml-1.5 inline-block size-3 bg-primary sm:size-4" />
            </h1>
            <p className="mt-5 max-w-lg text-lg leading-relaxed opacity-90">{issue.subtitle}</p>
            <p className="mt-5 text-sm opacity-75 tnum">
              {issue.byline} · {formatDate(issue.publishedAt)} ·{" "}
              {t("npi.mag.minutes", { count: minutes })}
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a
                href="#listen"
                className="inline-flex h-11 items-center gap-2 bg-primary px-5 text-sm font-bold text-primary-foreground hover:bg-primary/90"
              >
                <Headphones className="size-4" aria-hidden /> {t("npi.mag.listen.title")}
              </a>
              {issue.pdfPath && (
                <a
                  href="#download"
                  className="inline-flex h-11 items-center gap-2 border border-white/30 px-5 text-sm font-bold hover:border-primary"
                >
                  <Download className="size-4" aria-hidden /> {t("npi.mag.pdf.cta")}
                </a>
              )}
            </div>
          </div>
        </header>

        <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="min-w-0">
            <ListenPlayer issue={issue} onSection={setReading} />

            {/* Editor's note */}
            <section aria-labelledby="editor-note" className="mt-10">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">
                {t("npi.mag.editor")}
              </p>
              <h2 id="editor-note" className="sr-only">
                {t("npi.mag.editor")}
              </h2>
              <div className="mt-3 space-y-4 text-[17px] leading-[1.75]">
                {issue.editorNote.map((p, i) => (
                  <p
                    key={i}
                    className={cn(
                      i === 0 &&
                        "first-letter:float-left first-letter:mr-2 first-letter:font-display first-letter:text-6xl first-letter:font-extrabold first-letter:leading-[0.85] first-letter:text-primary",
                    )}
                  >
                    <Inline text={p} />
                  </p>
                ))}
              </div>
            </section>

            {issue.sections.map((s) => (
              <section
                key={s.id}
                id={`sec-${s.id}`}
                aria-labelledby={`h-${s.id}`}
                className={cn(
                  "mt-14 scroll-mt-24 transition-colors",
                  reading === s.id && "outline outline-2 outline-offset-8 outline-primary/40",
                )}
              >
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">
                  {s.kicker}
                </p>
                <h2
                  id={`h-${s.id}`}
                  className="mt-2 font-display text-3xl font-extrabold leading-[1.05] sm:text-4xl"
                >
                  {s.title}
                </h2>
                {s.standfirst && (
                  <p className="mt-3 text-lg font-semibold text-muted-foreground">{s.standfirst}</p>
                )}
                <div className="mt-6 space-y-5">
                  {s.blocks.map((b, i) => (
                    <NpiBlockView
                      key={i}
                      block={b}
                      slug={issue.slug}
                      position={`${s.id}-${i + 1}`}
                    />
                  ))}
                </div>
              </section>
            ))}

            {/* Quiz */}
            {issue.quiz.length > 0 && (
              <section
                aria-labelledby="npi-quiz"
                className="mt-14 rounded-2xl bg-ink p-6 text-ink-foreground sm:p-8"
              >
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">
                  {t("npi.mag.quiz.kicker")}
                </p>
                <h2 id="npi-quiz" className="mt-2 font-display text-3xl font-extrabold">
                  {t("npi.mag.quiz.title")}
                </h2>
                <ol className="mt-5 space-y-4">
                  {issue.quiz.map((q, i) => (
                    <li key={i} className="border-t border-white/15 pt-4">
                      <p className="font-semibold">
                        <span className="mr-2 text-primary">{i + 1}.</span>
                        {q.question}
                      </p>
                      <details
                        className="mt-2 text-sm"
                        onToggle={(e) => {
                          if ((e.currentTarget as HTMLDetailsElement).open)
                            trackEvent("npi_quiz_revealed", {
                              slug: issue.slug,
                              position: i + 1,
                            });
                        }}
                      >
                        <summary className="cursor-pointer font-semibold text-primary">
                          {t("npi.mag.quiz.reveal")}
                        </summary>
                        <p className="mt-2 opacity-90">{q.answer}</p>
                      </details>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {/* Glossary */}
            {issue.glossary.length > 0 && (
              <section aria-labelledby="npi-glossary" className="mt-14">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">
                  {t("npi.mag.glossary.kicker")}
                </p>
                <h2 id="npi-glossary" className="mt-2 font-display text-3xl font-extrabold">
                  {t("npi.mag.glossary.title")}
                </h2>
                <dl className="mt-5 grid gap-x-8 gap-y-4 sm:grid-cols-2">
                  {issue.glossary.map((g) => (
                    <div key={g.term} className="border-t-2 border-ink pt-2">
                      <dt className="font-extrabold">{g.term}</dt>
                      <dd className="mt-1 text-sm text-muted-foreground">{g.meaning}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}

            {/* Coming next */}
            <section aria-labelledby="npi-next" className="mt-14 border-2 border-primary p-6">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">
                {t("npi.mag.next.kicker", { volume: issue.next.volume })}
              </p>
              <h2 id="npi-next" className="mt-2 text-2xl font-extrabold">
                {issue.next.title}
              </h2>
              <p className="mt-2 text-muted-foreground">{issue.next.body}</p>
            </section>

            {issue.pdfPath && live && (
              <div className="mt-10">
                <NpiPdfGate issueId={issue.id} volume={issue.volume} slug={issue.slug} />
              </div>
            )}

            <div className="mt-10 grid gap-6 border-t border-border pt-6 sm:grid-cols-2">
              <NpiReactions issueId={issue.id} volume={issue.volume} slug={issue.slug} />
              <NpiShare
                title={`NO PUNT INTENDED. Vol. ${issue.volume}: ${issue.title}`}
                text={issue.subtitle}
                url={url}
                volume={issue.volume}
                slug={issue.slug}
              />
            </div>

            {live && <NpiSubscribe slug={issue.slug} source="issue" className="mt-10" />}

            <NpiComments issueId={issue.id} volume={issue.volume} slug={issue.slug} />

            <RgNotice className="mt-12" />
          </div>

          {/* Contents rail */}
          <aside className="hidden lg:block" aria-label={t("npi.mag.contents")}>
            <nav className="sticky top-24 border-t-4 border-ink pt-4">
              <p className="text-xs font-bold uppercase tracking-[0.16em]">
                {t("npi.mag.contents")}
              </p>
              <ol className="mt-3 space-y-2 text-sm">
                {issue.sections.map((s) => (
                  <li key={s.id}>
                    <a
                      href={`#sec-${s.id}`}
                      className={cn(
                        "block border-l-2 pl-3 hover:text-primary",
                        reading === s.id
                          ? "border-primary font-bold text-primary"
                          : "border-transparent",
                      )}
                    >
                      <span className="block text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
                        {s.kicker}
                      </span>
                      {s.title}
                    </a>
                  </li>
                ))}
                <li>
                  <a
                    href="#npi-quiz"
                    className="block border-l-2 border-transparent pl-3 hover:text-primary"
                  >
                    {t("npi.mag.quiz.title")}
                  </a>
                </li>
                {issue.pdfPath && live && (
                  <li>
                    <a
                      href="#download"
                      className="block border-l-2 border-transparent pl-3 font-semibold text-primary"
                    >
                      {t("npi.mag.pdf.cta")} <ArrowRight className="inline size-3.5" aria-hidden />
                    </a>
                  </li>
                )}
              </ol>
            </nav>
          </aside>
        </div>
      </article>
    </AppShell>
  );
}
