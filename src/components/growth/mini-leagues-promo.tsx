import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { RgNotice } from "@/components/rg-notice";
import { useSession } from "@/components/session";
import { trackEvent } from "@/lib/analytics";
import {
  festiveHref,
  isInLeague,
  loadFestiveCampaign,
  type FestiveCampaign,
  giveawayCopyArgs,
} from "@/lib/festive-campaign";
import { showsMemberCount } from "@/lib/leagues-data";
import { formatDayMonth } from "@/lib/format";

const fmt = (iso: string | null) => (iso ? formatDayMonth(iso) : "");

/**
 * Homepage card for Mini-Leagues, led by the public Festive League. The monthly giveaway strip appears only while an
 * admin has the giveaway open. Hidden when no festive league is running.
 */
export function MiniLeaguesPromo({ variant = "home" }: { variant?: "home" | "page" }) {
  const { t, i18n } = useTranslation("leagues");
  const { isSignedIn, loading } = useSession();
  const [c, setC] = useState<FestiveCampaign | null>(null);
  const [joined, setJoined] = useState(false);

  useEffect(() => {
    let live = true;
    void loadFestiveCampaign()
      .then((v) => live && setC(v))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);
  useEffect(() => {
    if (!c || !isSignedIn) return setJoined(false);
    let live = true;
    void isInLeague(c.invite_code).then((v) => live && setJoined(v));
    return () => {
      live = false;
    };
  }, [c, isSignedIn]);

  if (loading || !c) return null;
  const ctaTo = joined ? "/leagues" : festiveHref(c.invite_code);
  const track = (cta: string) =>
    trackEvent("festive_card_clicked", { cta, signed_in: isSignedIn, joined });

  return (
    <section
      aria-labelledby="mini-leagues-promo"
      className={`relative isolate overflow-hidden rounded-[2rem] [clip-path:inset(0_round_2rem)] transform-gpu border border-border bg-[#0c100d] p-5 text-white sm:p-8 lg:p-10 ${variant === "home" ? "mt-12 sm:mt-16" : "mb-8"}`}
    >
      <div className="pointer-events-none absolute -right-20 -top-24 -z-10 size-80 rounded-full bg-[#16A34A]/20 blur-3xl" />
      <div className="grid items-center gap-7 md:grid-cols-[minmax(0,1fr)_minmax(250px,340px)]">
        <div>
          <p className="flex items-center gap-2 text-xs font-bold text-[#4ADE80]">
            <span className="rounded-full bg-[#16A34A] px-1.5 py-0.5 text-white">
              {t("festive.promo.tag")}
            </span>
            {t("festive.promo.kicker")}
          </p>
          <h2
            id="mini-leagues-promo"
            className="mt-3 font-display text-4xl font-black leading-[.92] tracking-[-.06em] sm:text-6xl"
          >
            {t("festive.promo.title1")}
            <br />
            <span className="text-[#4ADE80]">{t("festive.promo.title2")}</span>
          </h2>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-white/70 sm:text-base">
            {t("festive.promo.body", { from: fmt(c.starts_at), to: fmt(c.ends_at) })}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to={ctaTo}
              onClick={() => track("join")}
              className="rounded-2xl inline-flex h-11 items-center gap-2 bg-[#16A34A] px-5 text-sm font-extrabold text-white hover:bg-[#1E9752]"
            >
              {joined ? t("festive.promo.open") : t("festive.cta")}{" "}
              <ArrowUpRight className="size-4" />
            </Link>
            {variant === "home" && (
              <Link
                to="/leagues"
                onClick={() => track("how")}
                className="inline-flex h-11 items-center gap-2 border border-white/15 px-5 text-sm font-bold text-white hover:bg-white/10"
              >
                {t("festive.promo.how")}
              </Link>
            )}
          </div>
          <p className="mt-4 text-xs font-semibold text-white/40">
            {c.giveaway_open ? t("festive.promo.fineGiveaway") : t("festive.promo.fine")}
          </p>
        </div>

        <div className="mx-auto w-full max-w-[340px] border border-white/10 bg-white/[.045] p-5">
          <p className="text-xs font-bold text-[#4ADE80]">{t("festive.promo.panel")}</p>
          {showsMemberCount(c.members) && (
            <p className="mt-1 flex items-baseline gap-2 font-display text-4xl font-extrabold tracking-tight">
              {c.members}
              <span className="text-xs font-semibold tracking-normal text-white/60">
                {t("festive.promo.membersIn")}
              </span>
            </p>
          )}
          <div className="my-4 flex h-24 items-end gap-2" aria-hidden="true">
            {[70, 100, 55].map((h, i) => (
              <div
                key={h}
                style={{ height: `${h}%` }}
                className="flex flex-1 justify-center border border-[#16A34A] bg-[#16A34A]/15 pt-2 font-display text-sm font-extrabold text-[#4ADE80]"
              >
                {[2, 1, 3][i]}
              </div>
            ))}
          </div>
          <dl className="divide-y divide-white/10 text-xs">
            {[
              [t("festive.promo.runs"), `${fmt(c.starts_at)} – ${fmt(c.ends_at)}`],
              [t("festive.promo.scoring"), t("festive.promo.scoringValue")],
              [t("festive.promo.size"), t("festive.promo.sizeValue")],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between py-2">
                <dt className="text-white/60">{k}</dt>
                <dd className="font-bold">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      {c.giveaway_open && (
        <div className="mt-6 flex flex-wrap items-center gap-4 border border-[#4ADE80]/35 bg-[#16A34A]/10 p-4">
          <Users className="size-5 shrink-0 text-[#4ADE80]" aria-hidden="true" />
          <div className="min-w-[min(100%,14rem)] flex-1">
            <p className="text-xs font-bold text-[#4ADE80]">
              {t("festive.giveawayTag")}{" "}
              <span className="ml-1 border border-white/30 px-1 text-white/70">
                {t("festive.ad")}
              </span>
            </p>
            <p className="mt-1 font-display text-base font-extrabold">
              {t("festive.giveawayTitle", giveawayCopyArgs(c, t, i18n.language))}
            </p>
            <p className="mt-1 text-xs text-white/65">{t("festive.giveawayBody")}</p>
          </div>
          <Link
            to="/leagues"
            hash="giveaway"
            hidden={variant === "page"}
            onClick={() => track("giveaway")}
            className="inline-flex h-10 items-center border border-white/20 px-4 text-xs font-bold hover:bg-white/10"
          >
            {t("festive.giveawayCta")}
          </Link>
        </div>
      )}
      <RgNotice variant="compact" className="mt-4 !text-white/50" />
    </section>
  );
}
