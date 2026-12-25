import { Link } from "@tanstack/react-router";
import { Check, Users, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { RgNotice } from "@/components/rg-notice";
import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import { useUserContext } from "@/components/user-context";
import { trackEvent } from "@/lib/analytics";
import {
  festiveHref,
  isInLeague,
  loadFestiveCampaign,
  type FestiveCampaign,
  giveawayCopyArgs,
} from "@/lib/festive-campaign";
import {
  fetchMyLeagues,
  joinLeague,
  leagueErrorKey,
  leagueInviteUrl,
  leagueShareText,
  showsMemberCount,
} from "@/lib/leagues-data";
import { getMemberSignals } from "@/lib/member-signals.functions";
import { whatsappUrl } from "@/lib/referral";
import { cn } from "@/lib/utils";

export const FESTIVE_JOIN_PLACEMENTS = [
  "after_pick",
  "fixtures",
  "match",
  "discover",
  "onboarding",
] as const;
export type FestiveJoinPlacement = (typeof FESTIVE_JOIN_PLACEMENTS)[number];

const DISMISS_ID = "festive-join-card";

/**
 * One-tap entry to the public Festive League. Shown after a member's pick, on the fixtures and match pages and at the
 * end of onboarding. Hidden when no festive league is running, when the member is already in it or is on a break, and
 * after they dismiss it. Signed-out visitors get a link to the invite page, where they can sign up. Giveaway wording
 * only appears while an admin has the giveaway open.
 */
export function FestiveJoinCard({
  placement,
  className,
  showIfJoined = false,
}: {
  placement: FestiveJoinPlacement;
  className?: string;
  /** Show the joined confirmation on first-visit welcome surfaces instead of hiding enrolled members. */
  showIfJoined?: boolean;
}) {
  const { t, i18n } = useTranslation("leagues");
  const { isSignedIn, loading } = useSession();
  const ctx = useUserContext();
  const [campaign, setCampaign] = useState<FestiveCampaign | null>(null);
  const [state, setState] = useState<"checking" | "show" | "hidden">("checking");
  const [busy, setBusy] = useState(false);
  const [joinedId, setJoinedId] = useState<string | null>(null);

  useEffect(() => {
    if (loading) return;
    let live = true;
    void (async () => {
      const c = await loadFestiveCampaign();
      if (!live) return;
      if (!c) return setState("hidden");
      if (isSignedIn) {
        const [signals, already] = await Promise.all([
          getMemberSignals(),
          isInLeague(c.invite_code),
        ]);
        if (!live) return;
        if (signals.onBreak) return setState("hidden");
        if (already) {
          if (!showIfJoined) return setState("hidden");
          const leagues = await fetchMyLeagues();
          const joined = leagues.find((league) => league.invite_code === c.invite_code);
          if (!live) return;
          if (!joined) return setState("hidden");
          setCampaign(c);
          setJoinedId(joined.id);
          setState("show");
          return;
        }
      }
      setCampaign(c);
      setState("show");
      trackEvent("festive_card_shown", { placement });
    })().catch(() => live && setState("hidden"));
    return () => {
      live = false;
    };
  }, [loading, isSignedIn, placement, showIfJoined]);

  if (state !== "show" || !campaign) return null;
  if (!joinedId && ctx.ready && ctx.isDismissed(DISMISS_ID)) return null;

  async function join() {
    if (!campaign) return;
    setBusy(true);
    try {
      const id = await joinLeague(campaign.invite_code);
      setJoinedId(id);
      trackEvent("league_joined", { via: `festive_card_${placement}` });
    } catch (err) {
      const key = leagueErrorKey(err instanceof Error ? err.message : "");
      toast.error(t(`errors.${key}`));
    } finally {
      setBusy(false);
    }
  }

  if (joinedId) {
    // The member is in: confirm, then give them the WhatsApp share and the table.
    const share = whatsappUrl(leagueShareText(campaign.name, campaign.invite_code));
    return (
      <aside
        aria-live="polite"
        className={cn("rounded-2xl border border-primary bg-primary-soft/60 p-4 sm:p-5", className)}
      >
        <p className="flex items-center gap-2 text-sm font-extrabold">
          <Check className="size-4 text-primary" aria-hidden />
          {t("festive.join.joinedTitle")}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">{t("festive.join.joinedBody")}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button asChild size="sm">
            <a
              href={share}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackEvent("festive_share_clicked", { placement })}
            >
              {t("festive.join.share")}
            </a>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link to="/leagues/$leagueId" params={{ leagueId: joinedId }}>
              {t("festive.join.view")}
            </Link>
          </Button>
        </div>
        <p className="mt-2 break-all text-[11px] text-muted-foreground">
          {leagueInviteUrl(campaign.invite_code)}
        </p>
      </aside>
    );
  }

  return (
    <aside
      aria-labelledby={`festive-join-${placement}`}
      className={cn("rounded-2xl relative border border-primary/40 bg-card p-4 sm:p-5", className)}
    >
      <button
        type="button"
        onClick={() => {
          ctx.dismiss(DISMISS_ID);
          trackEvent("festive_card_dismissed", { placement });
        }}
        className="absolute right-2 top-2 grid size-8 place-items-center text-muted-foreground hover:text-foreground"
        aria-label={t("festive.join.dismiss")}
      >
        <X className="size-4" aria-hidden />
      </button>
      <p className="text-xs font-bold text-primary">{t("festive.join.kicker")}</p>
      <h2
        id={`festive-join-${placement}`}
        className="mt-1 pr-8 font-display text-lg font-extrabold"
      >
        {t(`festive.join.title.${placement}`)}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">{t("festive.join.body")}</p>
      {showsMemberCount(campaign.members) && (
        <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold">
          <Users className="size-3.5 text-primary" aria-hidden />
          {t("festive.members", { count: campaign.members })}
        </p>
      )}
      {campaign.giveaway_open && (
        <p className="rounded-2xl mt-3 border border-primary/30 bg-primary-soft/50 p-2.5 text-xs leading-relaxed">
          <span className="mr-1.5 border border-foreground/40 px-1 text-xs font-bold">
            {t("festive.ad")}
          </span>
          {t("festive.giveawayLine", giveawayCopyArgs(campaign, t, i18n.language))}
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {isSignedIn ? (
          <Button size="sm" onClick={() => void join()} disabled={busy}>
            {t("festive.join.cta")}
          </Button>
        ) : (
          <Button asChild size="sm">
            <Link
              to={festiveHref(campaign.invite_code)}
              onClick={() => trackEvent("festive_card_clicked", { placement })}
            >
              {t("festive.join.ctaSignedOut")}
            </Link>
          </Button>
        )}
        <Link
          to="/leagues"
          className="text-xs font-semibold text-muted-foreground underline underline-offset-2 hover:text-foreground"
        >
          {t("festive.join.how")}
        </Link>
      </div>
      <p className="mt-2 text-xs font-semibold text-muted-foreground">
        {campaign.giveaway_open ? t("festive.promo.fineGiveaway") : t("festive.promo.fine")}
      </p>
      <RgNotice variant="compact" className="mt-1" />
    </aside>
  );
}
