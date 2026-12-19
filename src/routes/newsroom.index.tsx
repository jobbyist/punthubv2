import { PageArt } from "@/components/motion/page-art";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { AdSlot } from "@/components/ads/ad-units";
import { AppShell } from "@/components/layout/app-shell";
import { withAdBreaks } from "@/lib/ads";
import { analytics } from "@/lib/analytics";
import { formatDate } from "@/lib/format";
import { headT } from "@/lib/i18n/head";
import {
  fetchPublished,
  isCategory,
  NEWSROOM_CATEGORIES,
  type NewsroomCategory,
} from "@/lib/newsroom";
import { coverSrc } from "@/lib/newsroom-layout";

/** Articles revealed per step (owner: five at a time). */
const STEP = 5;

export const Route = createFileRoute("/newsroom/")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { category?: NewsroomCategory; page?: number } => {
    const page = Number(search["page"]);
    return {
      ...(isCategory(search["category"]) ? { category: search["category"] } : {}),
      ...(Number.isInteger(page) && page > 1 && page <= 100 ? { page } : {}),
    };
  },
  loader: async () => ({ articles: await fetchPublished({}).catch(() => null) }),
  head: ({ match, loaderData }) => {
    const t = headT(match.context.locale, "newsroom");
    const articles = loaderData?.articles ?? [];
    // "Show more" is a real link (?page=2, 3, ...), so search engines reach every article from the Newsroom.
    const page = match.search.page ?? 1;
    const canonical = `https://puntr.co.za/newsroom${page > 1 ? `?page=${page}` : ""}`;
    return {
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            name: t("meta.ogTitle"),
            url: "https://puntr.co.za/newsroom",
            description: t("meta.description"),
            publisher: { "@type": "Organization", name: "Puntr", url: "https://puntr.co.za/" },
            hasPart: articles.slice(0, page * STEP).map((a) => ({
              "@type": "NewsArticle",
              headline: a.title,
              url: `https://puntr.co.za/newsroom/${a.slug}`,
              datePublished: a.published_at,
              author: { "@type": "Person", name: a.author_name },
            })),
          }),
        },
      ],
      links: [
        { rel: "canonical", href: canonical },
        {
          rel: "alternate",
          type: "application/rss+xml",
          title: "Puntr Newsroom",
          href: "https://puntr.co.za/newsroom/rss.xml",
        },
      ],
      meta: [
        { title: t("meta.title") },
        { name: "description", content: t("meta.description") },
        { property: "og:title", content: t("meta.ogTitle") },
        { property: "og:description", content: t("meta.description") },
        { property: "og:type", content: "website" },
        { property: "og:url", content: "https://puntr.co.za/newsroom" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  component: Newsroom,
});

/** Card cover. Hidden from assistive technology: the headline beside it carries the same link. */
function Cover({
  article,
  eager = false,
}: {
  article: { slug: string; cover_image_url: string | null };
  eager?: boolean;
}) {
  return (
    <Link
      to="/newsroom/$slug"
      params={{ slug: article.slug }}
      tabIndex={-1}
      aria-hidden="true"
      className="group block aspect-[1200/630] overflow-hidden border-b border-border bg-muted"
    >
      <img
        src={coverSrc(article)}
        alt=""
        width={1200}
        height={630}
        loading={eager ? "eager" : "lazy"}
        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02] motion-reduce:transition-none"
      />
    </Link>
  );
}

function Newsroom() {
  const { t } = useTranslation("newsroom");
  const { category, page } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { articles } = Route.useLoaderData();
  const failed = articles === null;
  const data = category
    ? (articles ?? []).filter((a) => a.category === category)
    : (articles ?? []);

  useEffect(() => {
    analytics.newsroomViewed();
  }, []);

  const [limit, setLimit] = useState(STEP * (page ?? 1));
  useEffect(() => setLimit(STEP * (page ?? 1)), [category, page]);

  const [featured, ...restAll] = data;
  // The featured story counts as one of the five.
  const rest = restAll.slice(0, Math.max(0, limit - 1));
  const remaining = Math.max(0, data.length - limit);

  return (
    <AppShell>
      <div className="mx-auto max-w-[1100px] py-4 sm:py-8">
        <div className="flex items-center gap-8">
          <div className="puntr-rise min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
              {t("eyebrow")}
            </p>
            <h1 className="mt-3 text-[clamp(2.2rem,6vw,3.6rem)] leading-[1.05]">{t("title")}</h1>
            <p className="mt-4 max-w-[640px] text-muted-foreground">{t("lead")}</p>
          </div>
          <PageArt kind="news" className="hidden h-40 w-64 shrink-0 md:block" />
        </div>

        <div className="mt-8 flex flex-wrap gap-2" role="group" aria-label={t("eyebrow")}>
          {[undefined, ...NEWSROOM_CATEGORIES].map((c) => {
            const active = c === category;
            return (
              <button
                key={c ?? "all"}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  if (c) analytics.newsroomCategorySelected(c);
                  void navigate({ search: c ? { category: c } : {} });
                }}
                className={`border px-3 py-1.5 text-sm font-medium transition-colors ${
                  active
                    ? "border-primary bg-primary-soft text-primary"
                    : "border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                {c ? t(`cat.${c}`) : t("all")}
              </button>
            );
          })}
        </div>

        {(failed || data.length === 0) && (
          <p className="mt-10 text-muted-foreground">
            {failed ? t("error") : category ? t("emptyCat") : t("empty")}
          </p>
        )}

        {featured && (
          <article className="mt-10 border border-border">
            <Cover article={featured} eager />
            <div className="p-6 sm:p-8">
              <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                {featured.pinned_at ? t("pinned") : t("featured")} · {t(`cat.${featured.category}`)}
              </p>
              <h2 className="mt-3 text-2xl sm:text-3xl">
                <Link
                  to="/newsroom/$slug"
                  params={{ slug: featured.slug }}
                  className="hover:underline"
                >
                  {featured.title}
                </Link>
              </h2>
              <p className="mt-3 max-w-[680px] text-muted-foreground">{featured.excerpt}</p>
              <p className="mt-4 text-xs text-muted-foreground tnum">
                {formatDate(featured.published_at)} · {t(featured.origin === "ai" ? "byAi" : "by", { author: featured.author_name })}
              </p>
              <Link
                to="/newsroom/$slug"
                params={{ slug: featured.slug }}
                className="mt-3 inline-block text-sm font-semibold text-primary hover:underline"
              >
                {t("readMore")}
              </Link>
            </div>
          </article>
        )}

        {featured && <AdSlot placement="newsroom-top" format="banner" className="mt-6" />}

        {rest.length > 0 && (
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {withAdBreaks(rest, 4).map((entry) => {
              if (entry.kind === "ad") {
                return (
                  <AdSlot
                    key={`ad-${entry.index}`}
                    placement="newsroom-feed"
                    format="card"
                    seed={entry.index}
                  />
                );
              }
              const a = entry.item;
              return (
                <article key={a.id} className="flex flex-col border border-border">
                  <Cover article={a} />
                  <div className="flex flex-1 flex-col p-5">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">
                      {t(`cat.${a.category}`)}
                    </p>
                    <h3 className="mt-2 text-lg leading-snug">
                      <Link
                        to="/newsroom/$slug"
                        params={{ slug: a.slug }}
                        className="hover:underline"
                      >
                        {a.title}
                      </Link>
                    </h3>
                    <p className="mt-2 flex-1 text-sm text-muted-foreground">{a.excerpt}</p>
                    <p className="mt-3 text-xs text-muted-foreground tnum">
                      {formatDate(a.published_at)}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {remaining > 0 && (
          <div className="mt-8 flex flex-col items-center gap-2">
            <Link
              to="/newsroom"
              search={{ ...(category ? { category } : {}), page: Math.floor(limit / STEP) + 1 }}
              replace
              resetScroll={false}
              className="border border-border px-5 py-2.5 text-sm font-semibold transition-colors hover:border-primary hover:text-primary"
            >
              {t("showMore", { count: Math.min(STEP, remaining) })}
            </Link>
            <p className="text-xs text-muted-foreground tnum">
              {t("showing", { shown: limit, total: data.length })}
            </p>
          </div>
        )}
      </div>
    </AppShell>
  );
}
