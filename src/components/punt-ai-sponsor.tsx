import { ExternalLink, X } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { SponsoredLabel } from "@/components/ads/ad-units";
import { recordAdEvent, useAds } from "@/components/ads/ads-provider";
import { OffshoreNote } from "@/components/ads/offshore-note";
import { RgNotice } from "@/components/rg-notice";
import { useVisibleOnce } from "@/hooks/use-visible-once";
import { chatCreatives, PUNT_AI_SPONSOR_PLACEMENT } from "@/lib/punt-ai-sponsor";

/**
 * A partner's approved creative between two turns, apart from the answer. It is chosen without looking at anything
 * the member typed. Nothing shows without a creative approved for the chat, or to anyone not 18+ attested.
 */
export function PuntAiSponsor({ turn }: { turn: number }) {
  const { t } = useTranslation("punt-ai");
  const ads = useAds();
  const [closed, setClosed] = useState(false);
  const options = ads.eligible && ads.ageConfirmed ? chatCreatives(ads.creatives) : [];
  const creative = closed ? undefined : options[turn % Math.max(1, options.length)];
  const ref = useVisibleOnce<HTMLElement>(creative ? creative.id : null, () => {
    if (creative)
      recordAdEvent(creative.partner_id, creative.id, PUNT_AI_SPONSOR_PLACEMENT, "impression");
  });
  if (!creative) return null;

  return (
    <aside
      ref={ref}
      aria-label={t("sponsor.label")}
      className="rounded-2xl border border-dashed border-foreground/40 bg-muted/40 p-3 text-sm"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2">
          <SponsoredLabel kind="advertisement" />
          <span className="text-xs font-semibold">{creative.partner_name}</span>
        </span>
        <button
          type="button"
          aria-label={t("sponsor.dismiss")}
          onClick={() => {
            recordAdEvent(creative.partner_id, creative.id, PUNT_AI_SPONSOR_PLACEMENT, "dismiss");
            setClosed(true);
          }}
          className="grid size-7 place-items-center text-muted-foreground hover:text-foreground"
        >
          <X className="size-3.5" />
        </button>
      </div>
      {creative.image_url && (
        <img src={creative.image_url} alt="" loading="lazy" className="mt-2 w-full" />
      )}
      <p className="mt-2 font-bold">{creative.headline}</p>
      {creative.body && <p className="mt-1 text-xs">{creative.body}</p>}
      <a
        href={creative.tracking_link}
        target="_blank"
        rel="sponsored nofollow noopener noreferrer"
        onClick={() =>
          recordAdEvent(creative.partner_id, creative.id, PUNT_AI_SPONSOR_PLACEMENT, "click")
        }
        className="rounded-2xl mt-2 inline-flex items-center gap-2 border-2 border-ink bg-background px-3 py-2 text-xs font-bold hover:border-primary"
      >
        {creative.cta_label}
        <ExternalLink className="size-3.5" aria-hidden="true" />
      </a>
      <OffshoreNote slug={creative.partner_slug} className="mt-2" />
      <p className="mt-2 text-[11px] text-muted-foreground">
        {creative.terms_line ? `${creative.terms_line} · ` : ""}
        {t("sponsor.terms")}
      </p>
      <RgNotice variant="compact" className="mt-1" />
    </aside>
  );
}
