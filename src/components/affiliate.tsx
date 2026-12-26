import { ExternalLink } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import { PartnerLogo } from "@/components/partner-logo";
import { RgNotice } from "@/components/rg-notice";
import { AdChip } from "@/components/ads/ad-chip";
import { AdFreeLink } from "@/components/ads/ad-units";
import { recordAdEvent, useAds } from "@/components/ads/ads-provider";
import { OffshoreNote } from "@/components/ads/offshore-note";
import { useVisibleOnce } from "@/hooks/use-visible-once";
import { platforms } from "@/lib/mock-data";
import { trackEvent } from "@/lib/analytics";

/**
 * Sponsored bookmaker placements. The public view exposes only live partner names and tracking URLs;
 * commission terms, contacts and internal notes remain admin-only. An 18+ confirmation (session or profile)
 * is required before links are revealed. Puntr Pro members and members on a break never see it.
 */
export function AffiliateBanner({ label = "homepage" }: { label?: string }) {
  const { t } = useTranslation("affiliate");
  const ads = useAds();
  const data = ads.partners;
  const ageConfirmed = ads.ageConfirmed;

  // Counted once the partner links are actually on screen.
  const ref = useVisibleOnce<HTMLDivElement>(
    ads.eligible && ageConfirmed ? `${label}:${data.length}` : null,
    () => data.forEach((partner) => recordAdEvent(partner.id, null, label, "impression")),
  );

  if (!ads.eligible) return null;

  const confirmAge = ads.confirmAge;

  return (
    <section aria-label={t("placement.title")} className="rounded-[1.375rem] bg-card p-5 sm:p-6">
      <div className="flex items-center gap-2.5">
        <AdChip />
        <h2 className="text-lg font-bold">{t("placement.title")}</h2>
      </div>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
        {t("placement.description")}
      </p>

      {!ageConfirmed ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface p-4">
          <p className="text-sm font-medium">{t("placement.agePrompt")}</p>
          <button
            type="button"
            onClick={confirmAge}
            className="min-h-11 rounded-2xl bg-primary px-5 text-sm font-bold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {t("placement.confirm")}
          </button>
        </div>
      ) : (
        <div ref={ref} className="mt-4 grid gap-3 sm:grid-cols-2">
          {data.map((partner) => {
            const logo = ads.logoFor(partner.name, partner.slug);
            return (
              <a
                key={partner.id}
                href={partner.tracking_link}
                target="_blank"
                rel="sponsored nofollow noopener noreferrer"
                onClick={() => {
                  recordAdEvent(partner.id, null, label, "click");
                  trackEvent("affiliate_partner_click", {
                    partner_id: partner.id,
                    partner_name: partner.name,
                    placement: label,
                  });
                }}
                className="group flex min-w-0 items-center gap-4 rounded-2xl border border-border p-3 transition-colors hover:border-primary/50"
              >
                {/* The partner's logo as supplied, on white: never recoloured. */}
                <span className="grid h-16 w-28 shrink-0 place-items-center rounded-xl bg-white p-2.5 ring-1 ring-black/5">
                  {logo ? (
                    <img
                      src={logo}
                      alt=""
                      loading="lazy"
                      className="max-h-11 max-w-full object-contain"
                    />
                  ) : (
                    <span className="text-sm font-bold text-ink">{partner.name}</span>
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-base font-bold">{partner.name}</span>
                  <span className="block text-sm text-muted-foreground">
                    {t("placement.visit")}
                  </span>
                  <OffshoreNote slug={partner.slug} className="mt-1" />
                </span>
                <ExternalLink
                  className="size-[1.125rem] shrink-0 text-primary transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </a>
            );
          })}
        </div>
      )}

      <div className="mt-4">
        <p className="text-xs leading-relaxed text-muted-foreground">
          {t("disclosure.short")}{" "}
          <Link
            to="/affiliate-disclosure"
            className="font-semibold text-foreground underline underline-offset-2"
          >
            {t("disclosure.read")}
          </Link>
        </p>
        <RgNotice variant="ad" />
        <AdFreeLink />
      </div>
    </section>
  );
}

export function PlatformRail() {
  const { t } = useTranslation("affiliate");
  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      {platforms.slice(0, 9).map((p) => (
        <div
          key={p.name}
          className="card-surface group grid h-16 min-w-[100px] flex-1 place-items-center px-3 shadow-soft transition-transform hover:-translate-y-0.5 sm:min-w-[130px] sm:px-5"
        >
          <PartnerLogo
            src={p.logo}
            alt={t("logoAlt", { name: p.name })}
            loading="lazy"
            className="w-auto"
          />
        </div>
      ))}
    </div>
  );
}
