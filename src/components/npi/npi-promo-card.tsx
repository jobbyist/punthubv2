import { Link } from "@tanstack/react-router";
import { ArrowRight, Headphones } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { useSession } from "@/components/session";
import { trackEvent } from "@/lib/analytics";
import { readingMinutes } from "@/lib/npi-issue";
import { fetchLiveIssues, type LoadedIssue } from "@/lib/npi-magazine";
import { cn } from "@/lib/utils";

/**
 * The NO PUNT INTENDED. promo card on the homepage and Discover, for signed-in members only. It always shows the
 * newest live volume, so a scheduled volume takes over the card by itself on its release date.
 */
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

  useEffect(() => {
    if (!isSignedIn) return;
    let live = true;
    void fetchLiveIssues(1).then((list) => {
      if (live) setIssue(list[0] ?? null);
    });
    return () => {
      live = false;
    };
  }, [isSignedIn]);

  if (loading || !isSignedIn || !issue) return null;

  return (
    <section
      aria-labelledby={`npi-promo-${placement}`}
      className={cn(
        "grid overflow-hidden border border-ink bg-ink text-ink-foreground sm:grid-cols-[180px_1fr]",
        className,
      )}
    >
      <Link
        to="/no-punt-intended/$slug"
        params={{ slug: issue.slug }}
        onClick={() =>
          trackEvent("npi_promo_clicked", { placement, volume: issue.volume, target: "cover" })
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
      <div className="flex flex-col justify-center gap-3 p-5 sm:p-6">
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
              trackEvent("npi_promo_clicked", { placement, volume: issue.volume, target: "read" })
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
              trackEvent("npi_promo_clicked", { placement, volume: issue.volume, target: "listen" })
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
