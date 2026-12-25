import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import { useAsync } from "@/hooks/use-async";
import { trackEvent } from "@/lib/analytics";
import { formatDate, money } from "@/lib/format";
import { whatsappUrl } from "@/lib/referral";
import {
  chooseReferralOfferVoucher,
  isReferralOfferVoucher,
  loadReferralOffer,
  offerInviteUrl,
  offerShareText,
  type ReferralOfferVoucher,
} from "@/lib/referral-offer";

/**
 * "Refer 3 friends" Festive League offer, shown only to invited members once it is announced. Gives the member's
 * personal link (the only link that credits them), their progress, the voucher choice and what happens on 24 Dec.
 * `leagueId` or `leagueCode` limits it to one league's page.
 */
export function ReferralOfferCard({
  leagueId,
  leagueCode,
  className,
}: {
  leagueId?: string;
  leagueCode?: string;
  className?: string;
}) {
  const { t } = useTranslation("leagues");
  const { user } = useSession();
  const [tick, setTick] = useState(0);
  const [busy, setBusy] = useState(false);
  const { data: offer } = useAsync(
    () => (user ? loadReferralOffer() : Promise.resolve(null)),
    [user?.id, tick],
  );

  if (
    !offer ||
    (leagueId && offer.league_id !== leagueId) ||
    (leagueCode && offer.league_code !== leagueCode.toUpperCase())
  )
    return null;

  const url = offerInviteUrl(offer.league_code, offer.ref_code);
  const voucher = money(offer.voucher_value_cents / 100);
  const left = Math.max(0, offer.target - offer.count);
  const options = offer.voucher_options.filter(isReferralOfferVoucher);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      toast.success(t("offer.copied"));
      trackEvent("referral_offer_link_shared", { channel: "copy" });
    } catch {
      toast.error(t("errors.generic"));
    }
  }

  async function choose(choice: ReferralOfferVoucher) {
    setBusy(true);
    try {
      const status = await chooseReferralOfferVoucher(choice);
      if (status === "saved") {
        toast.success(t("offer.choiceSaved", { brand: t(`offer.voucher.${choice}`) }));
        trackEvent("referral_offer_voucher_chosen", { choice });
        setTick((n) => n + 1);
      } else toast.error(t("offer.choiceError"));
    } catch {
      toast.error(t("offer.choiceError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      className={`card-surface border-primary p-5 ${className ?? ""}`}
      aria-labelledby="referral-offer-title"
    >
      <p className="text-xs font-bold text-primary">{t("offer.kicker")}</p>
      <h2 id="referral-offer-title" className="mt-1 text-lg">
        {t("offer.title")}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {t("offer.body", {
          target: offer.target,
          voucher,
          months: offer.pro_months,
          ends: formatDate(offer.ends_at),
        })}
      </p>

      <p className="mt-4 text-sm font-semibold tnum" role="status">
        {t("offer.progress", { count: offer.count, target: offer.target })}
      </p>
      <div
        className="rounded-full mt-2 h-2 w-full bg-muted"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={offer.target}
        aria-valuenow={Math.min(offer.count, offer.target)}
        aria-label={t("offer.progressLabel")}
      >
        <div
          className="rounded-full h-2 bg-primary"
          style={{ width: `${Math.min(100, (offer.count / offer.target) * 100)}%` }}
        />
      </div>
      {offer.friends.length > 0 && (
        <p className="mt-2 text-xs text-muted-foreground">
          {t("offer.friends", { names: offer.friends.map((f) => `@${f.username}`).join(", ") })}
        </p>
      )}

      {offer.status === "open" && (
        <>
          <p className="mt-4 text-sm">{t("offer.left", { count: left })}</p>
          <p className="rounded-2xl mt-2 break-all border border-border bg-muted/40 p-3 font-mono text-xs">
            {url}
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            <Button variant="outline" onClick={() => void copy()}>
              {t("offer.copy")}
            </Button>
            <Button asChild variant="outline">
              <a
                href={whatsappUrl(offerShareText(url))}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackEvent("referral_offer_link_shared", { channel: "whatsapp" })}
              >
                {t("offer.whatsapp")}
              </a>
            </Button>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">{t("offer.linkNote")}</p>
        </>
      )}

      {offer.status === "closed" && <p className="mt-4 text-sm">{t("offer.closed")}</p>}

      {offer.status === "unlocked" && (
        <div className="mt-4 border-t border-border pt-4">
          <p className="text-sm font-semibold">{t("offer.unlocked")}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {offer.choice
              ? t("offer.chosen", { brand: t(`offer.voucher.${offer.choice}`) })
              : t("offer.choose", { voucher })}
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            {options.map((o) => (
              <Button
                key={o}
                variant={offer.choice === o ? "default" : "outline"}
                disabled={busy}
                aria-pressed={offer.choice === o}
                onClick={() => void choose(o)}
              >
                {t(`offer.voucher.${o}`)}
              </Button>
            ))}
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            {offer.pro_granted_at && offer.pro_until
              ? t("offer.proOn", { date: formatDate(offer.pro_until) })
              : t("offer.rewardDay", {
                  date: formatDate(offer.reward_at),
                  months: offer.pro_months,
                })}
          </p>
        </div>
      )}

      {offer.status === "sent" && (
        <div className="mt-4 border-t border-border pt-4">
          <p className="text-sm font-semibold">
            {t("offer.sent", { brand: offer.choice ? t(`offer.voucher.${offer.choice}`) : "" })}
          </p>
          {offer.voucher_code && (
            <p className="rounded-2xl mt-2 break-all border border-border bg-muted/40 p-3 font-mono text-sm">
              {offer.voucher_code}
            </p>
          )}
          <p className="mt-2 text-xs text-muted-foreground">
            {offer.pro_granted_at && offer.pro_until
              ? t("offer.proOn", { date: formatDate(offer.pro_until) })
              : t("offer.rewardDay", {
                  date: formatDate(offer.reward_at),
                  months: offer.pro_months,
                })}
          </p>
        </div>
      )}

      {offer.status === "rejected" && <p className="mt-4 text-sm">{t("offer.rejected")}</p>}

      <p className="mt-4 text-xs text-muted-foreground">{t("offer.terms")}</p>
    </section>
  );
}
