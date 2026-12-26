import { ArrowUpRight } from "lucide-react";
import { useTranslation } from "react-i18next";

import { recordAdEvent, useAds } from "@/components/ads/ads-provider";
import { OffshoreNote } from "@/components/ads/offshore-note";
import { AdChip } from "@/components/ads/ad-chip";
import { RgNotice } from "@/components/rg-notice";
import { useNow } from "@/hooks/use-now";
import { useVisibleOnce } from "@/hooks/use-visible-once";
import { partnerHeldFrom, type AdPartner } from "@/lib/ads";
import { trackEvent } from "@/lib/analytics";
import { formatTime, odds as formatOdds } from "@/lib/format";
import {
  CARD_BOOKMAKERS,
  freshPrice,
  priceKey,
  useBookmakerPrices,
  type BookmakerPrice,
} from "@/lib/odds/bookmaker-prices";
import { cn } from "@/lib/utils";

/**
 * The "Bookmakers" part of a match card: a labelled ad with each live partner's match-result prices, or a plain link
 * when Puntr has no fresh price. Every link is Puntr's own tracking link. Nothing shows to Puntr Pro members, to a
 * member on a break or before 18+ is confirmed. Picks always use Puntr's odds, never these.
 */
export function BookmakerPanel(props: PanelProps) {
  const ads = useAds();
  if (!ads.eligible || !ads.ageConfirmed) return null;
  const partners = CARD_BOOKMAKERS.map((slug) => ads.partners.find((p) => p.slug === slug)).filter(
    (p): p is AdPartner => Boolean(p) && !partnerHeldFrom(p!.slug, props.placement ?? "match-card"),
  );
  return partners.length ? <Panel {...props} partners={partners} /> : null;
}

/** A page can hold thirty cards. They count as one view of the ad per page every half hour, not thirty writes. */
const seenOn = new Map<string, number>();
function firstOnPage(placement: string) {
  const key = `${placement}:${window.location.pathname}`;
  const last = seenOn.get(key);
  if (last && Date.now() - last < 30 * 60_000) return false;
  seenOn.set(key, Date.now());
  return true;
}

type PanelProps = {
  fixtureId: string;
  home: string;
  away: string;
  /** Names the three prices when no pick buttons sit above them. */
  labels?: boolean;
  placement?: string;
  className?: string;
};

function Panel({
  fixtureId,
  home,
  away,
  labels = false,
  placement = "match-card",
  className,
  partners,
}: PanelProps & { partners: AdPartner[] }) {
  const { t } = useTranslation("affiliate");
  const { logoFor } = useAds();
  const now = useNow(60_000);
  const all = useBookmakerPrices();
  const rows = partners.map((partner) => ({
    partner,
    price: freshPrice(all[priceKey(fixtureId, partner.slug ?? "")], now),
  }));
  const priced = rows.filter((r) => r.price);
  const ref = useVisibleOnce<HTMLElement>(partners.map((p) => p.id).join(":"), () => {
    if (!firstOnPage(placement)) return;
    partners.forEach((p) => recordAdEvent(p.id, null, placement, "impression"));
  });

  return (
    <aside
      ref={ref}
      aria-label={t("panel.aria", { home, away })}
      className={cn("@container rounded-2xl bg-surface p-3", className)}
    >
      <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1 px-0.5">
        <AdChip />
        <p className="text-[13px] font-bold">{t("panel.title")}</p>
        {priced[0]?.price && (
          <p className="w-full text-xs text-muted-foreground tnum @3xs:ml-auto @3xs:w-auto @3xs:text-right">
            {t("panel.readAt", {
              name: priced[0].partner.name,
              time: formatTime(priced[0].price.readAt),
            })}
          </p>
        )}
      </div>
      <ul className="grid gap-1.5">
        {rows.map(({ partner, price }) => (
          <li key={partner.id}>
            <a
              href={partner.tracking_link}
              target="_blank"
              rel="sponsored nofollow noopener noreferrer"
              aria-label={
                price
                  ? t("panel.pricesAria", {
                      name: partner.name,
                      home,
                      away,
                      h: formatOdds(price.home),
                      d: formatOdds(price.draw),
                      a: formatOdds(price.away),
                    })
                  : t("panel.seeOdds", { name: partner.name })
              }
              onClick={() => {
                recordAdEvent(partner.id, null, placement, "click");
                trackEvent("affiliate_partner_click", {
                  partner_id: partner.id,
                  partner_name: partner.name,
                  placement,
                  creative: price ? "prices" : "link",
                });
              }}
              className="flex min-h-13 flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border border-border bg-card px-2.5 py-1.5 transition-colors hover:border-primary/50"
            >
              <PartnerMark partner={partner} src={logoFor(partner.name, partner.slug)} />
              {price ? (
                <Prices price={price} labels={labels} />
              ) : (
                <span className="min-w-0 flex-1 text-center text-sm font-semibold">
                  {t("panel.seeOddsShort")}
                </span>
              )}
              <ArrowUpRight
                className="ml-auto size-[1.125rem] shrink-0 text-primary @3xs:order-2"
                aria-hidden
              />
            </a>
          </li>
        ))}
      </ul>
      <div className="mt-2 px-0.5">
        <RgNotice variant="ad" />
        {priced.length > 0 && (
          <p className="text-xs leading-relaxed text-muted-foreground">{t("panel.canChange")}</p>
        )}
        {partners.map((p) => (
          <OffshoreNote key={p.id} slug={p.slug} name={p.name} className="mt-0.5 text-xs" />
        ))}
      </div>
    </aside>
  );
}

/** The partner's own logo, unaltered, on a white plate so it reads in dark mode too. */
function PartnerMark({ partner, src }: { partner: AdPartner; src: string | null }) {
  return (
    <span className="grid h-9 w-[4.25rem] shrink-0 place-items-center rounded-lg bg-white p-1">
      {src ? (
        <img
          src={src}
          alt={partner.name}
          loading="lazy"
          className="max-h-7 max-w-full object-contain"
        />
      ) : (
        <span className="text-sm font-bold text-ink">{partner.name}</span>
      )}
    </span>
  );
}

function Prices({ price, labels }: { price: BookmakerPrice; labels: boolean }) {
  const { t } = useTranslation("affiliate");
  return (
    // In a narrow card the prices take a row of their own under the logo, so they never overlap.
    <span className="order-1 grid w-full min-w-0 grid-cols-3 gap-1 text-center @3xs:w-auto @3xs:flex-1">
      {(["home", "draw", "away"] as const).map((o) => (
        <span key={o} className="flex flex-col items-center justify-center">
          {labels && <span className="text-xs text-muted-foreground">{t(`panel.${o}`)}</span>}
          <span className="font-display text-base font-extrabold leading-tight tnum">
            {formatOdds(price[o])}
          </span>
        </span>
      ))}
    </span>
  );
}
