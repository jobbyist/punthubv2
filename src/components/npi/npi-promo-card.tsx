import { Link } from "@tanstack/react-router";
import { ArrowRight, Headphones, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { useSession } from "@/components/session";
import { trackEvent } from "@/lib/analytics";
import { readingMinutes } from "@/lib/npi-issue";
import { fetchLiveIssues, type LoadedIssue } from "@/lib/npi-magazine";
import { cn } from "@/lib/utils";

/**
 * The NO PUNT INTENDED. promo card on the homepage and Discover, for signed-in members only. It always shows the
 * newest live volume, so a scheduled volume takes over the card by itself on its release date: the card checks again
 * when the tab comes back into view and every 10 minutes. Closing it hides that volume on this device, on both pages;
 * the next volume brings the card back.
 */
const DISMISS_KEY = "puntr:npi-promo:dismissed";
const DISMISS_EVENT = "puntr:npi-promo-dismissed";
const REFRESH_MS = 10 * 60 * 1000;

function dismissedSlug(): string | null {
  try {
    return window.localStorage.getItem(DISMISS_KEY);
  } catch {
    return null;
  }
}

export function NpiPromoCard({
  placement,
  className,
}: {
  placement: "home" | "discover";
  className?: string;
}) {
  const { t } = useTranslation("common");
  const { isSignedIn, loading } = useSession();
  const [issue, setIssue] = useState<LoadedIssue | null>(null);
  const [hidden, setHidden] = useState<string | null>(null);

  useEffect(() => {
    if (!isSignedIn) return;
    let live = true;
    const load = () =>
      void fetchLiveIssues(1)
        .then((list) => {
          if (live) setIssue(list[0] ?? null);
        })
        .catch(() => undefined);
    load();
    setHidden(dismissedSlug());
    const onVisible = () => {
      if (document.visibilityState === "visible") load();
    };
    const onDismiss = () => setHidden(dismissedSlug());
    const timer = window.setInterval(load, REFRESH_MS);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener(DISMISS_EVENT, onDismiss);
    window.addEventListener("storage", onDismiss);
    return () => {
      live = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener(DISMISS_EVENT, onDismiss);
      window.removeEventListener("storage", onDismiss);
    };
  }, [isSignedIn]);

  const show = !loading && isSignedIn && issue !== null && hidden !== issue.slug;
  useEffect(() => {
    if (show && issue) trackEvent("npi_promo_shown", { placement, slug: issue.slug });
  }, [show, issue, placement]);

  if (!show || !issue) return null;

  const dismiss = () => {
    try {
      window.localStorage.setItem(DISMISS_KEY, issue.slug);
    } catch {
      /* private mode: hide for this page only */
    }
    setHidden(issue.slug);
    window.dispatchEvent(new Event(DISMISS_EVENT));
    trackEvent("npi_promo_dismissed", { placement, slug: issue.slug });
  };

  return (
    <section
      aria-labelledby={`npi-promo-${placement}`}
      className={cn(
        "relative grid overflow-hidden rounded-2xl border border-ink bg-ink text-ink-foreground sm:grid-cols-[180px_1fr]",
        className,
      )}
    >
      <button
        type="button"
        onClick={dismiss}
        aria-label={t("npi.mag.promo.dismiss")}
        title={t("npi.mag.promo.dismiss")}
        className="absolute right-2 top-2 z-10 grid size-9 place-items-center bg-ink/80 text-ink-foreground hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <X className="size-4" aria-hidden />
      </button>
      <Link
        to="/no-punt-intended/$slug"
        params={{ slug: issue.slug }}
        onClick={() =>
          trackEvent("npi_promo_clicked", { placement, slug: issue.slug, cta: "cover" })
        }
        className="block bg-black"
        tabIndex={-1}
        aria-hidden
      >
        <img
          src={issue.cover}
          alt=""
          width={1200}
          height={1600}
          loading="lazy"
          className="mx-auto h-56 w-auto sm:h-full sm:w-full sm:object-cover"
        />
      </Link>
      <div className="flex flex-col justify-center gap-3 p-5 pr-12 sm:p-6 sm:pr-14">
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-primary">
          {t("npi.mag.promo.eyebrow", { volume: issue.volume })}
        </p>
        <h2
          id={`npi-promo-${placement}`}
          className="font-display text-2xl font-extrabold uppercase leading-[1.05] sm:text-3xl"
        >
          {issue.title}
        </h2>
        <p className="max-w-xl text-sm leading-relaxed opacity-85">{issue.subtitle}</p>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/no-punt-intended/$slug"
            params={{ slug: issue.slug }}
            onClick={() =>
              trackEvent("npi_promo_clicked", { placement, slug: issue.slug, cta: "read" })
            }
            className="inline-flex h-11 items-center gap-2 bg-primary px-5 text-sm font-bold text-primary-foreground hover:bg-primary/90"
          >
            {t("npi.mag.promo.read")} <ArrowRight className="size-4" aria-hidden />
          </Link>
          <Link
            to="/no-punt-intended/$slug"
            params={{ slug: issue.slug }}
            hash="listen"
            onClick={() =>
              trackEvent("npi_promo_clicked", { placement, slug: issue.slug, cta: "listen" })
            }
            className="inline-flex h-11 items-center gap-2 border border-white/30 px-4 text-sm font-semibold hover:border-primary"
          >
            <Headphones className="size-4" aria-hidden /> {t("npi.mag.promo.listen")}
          </Link>
          <span className="text-xs opacity-70">
            {t("npi.mag.promo.meta", { count: readingMinutes(issue) })}
          </span>
        </div>
      </div>
    </section>
  );
}
