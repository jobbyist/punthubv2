import { LatestFromPuntr } from "@/components/latest-from-puntr";
import { PslHubBanner } from "@/components/competitions/psl-hub-banner";
import { MatchdayPrompt } from "@/components/growth/matchday-prompt";
import { MiniLeaguesPromo } from "@/components/growth/mini-leagues-promo";
import { TheGoodSportPromo } from "@/components/podcast/the-good-sport";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { MotionConfig, motion } from "motion/react";
import { Check, Play, X as CloseIcon } from "lucide-react";

import { AffiliateBanner, PlatformRail } from "@/components/affiliate";
import { BadgeMarquee } from "@/components/motion/badge-marquee";
import { HeroBackdrop } from "@/components/motion/hero-backdrop";
import { HeroPick } from "@/components/home/hero-pick";
import { LiveMatchdayMarquee } from "@/components/live-matchday-marquee";
import { MatchdayWidget } from "@/components/favourites/matchday-widget";
import { IllustrativeFixtures } from "@/components/illustrative-panels";
import { useSession } from "@/components/session";
import { useUserContext } from "@/components/user-context";
import type { NextAction } from "@/lib/user-context";
import { BookmakerIndependenceNotice } from "@/components/bookmaker-independence-notice";
import { YouTubeShort } from "@/components/youtube-short";
import { Button } from "@/components/ui/button";
import { PuntAiPromo } from "@/components/punt-ai-promo";
import { PuntPointsPromo } from "@/components/rewards/puntpoints-promo";
import { PuntPicksPromo } from "@/components/puntpicks/puntpicks-promo";
import { RgNotice } from "@/components/rg-notice";
import { SHOW_BOOKMAKER_WALL } from "@/lib/flags";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { headT } from "@/lib/i18n/head";
import { fetchUpcomingFixtures, type UpcomingFixture } from "@/lib/fixtures";
import { fetchPrices, priceOf, type FixturePriceBoard } from "@/lib/odds/prices";
import { heroFixtures, openFixtures } from "@/lib/quick-picks";
import { pinPslFirst } from "@/lib/psl/flags";
import { trackEvent } from "@/lib/analytics";
import { LiveNowStrip } from "@/components/live-score";
import { HomeMatchday } from "@/components/home/home-matchday";
import { MemberSnapshot } from "@/components/home/member-snapshot";
import { NpiPromoCard } from "@/components/npi/npi-promo-card";
import { PitchLines } from "@/components/feature/feature-hero";
import { ComingUp, NewOnPuntr } from "@/components/updates/updates-lists";
import { openArenaExtras, openArenaSports } from "@/lib/fantasy-access";
import { openMarketFeatures } from "@/lib/market/api";

/** The hero never waits long for prices: without them the matches simply keep their normal order. */
const HERO_PRICE_WAIT_MS = 1_500;

/** Three real matches for the guest hero: PSL first, then the most popular, preferring ones with published prices. */
async function pickHeroFixtures(rows: UpcomingFixture[]): Promise<UpcomingFixture[]> {
  const candidates = pinPslFirst(
    openFixtures(rows, new Date())
      .sort((a, b) => (b.pick_points ?? 0) - (a.pick_points ?? 0))
      .slice(0, 12),
  );
  if (candidates.length === 0) return [];
  const prices = await Promise.race([
    fetchPrices(candidates.map((f) => f.id)).catch(() => ({}) as Record<string, FixturePriceBoard>),
    new Promise<Record<string, never>>((resolve) =>
      setTimeout(() => resolve({}), HERO_PRICE_WAIT_MS),
    ),
  ]);
  const priced = new Set(
    Object.entries(prices)
      .filter(([, p]) => ["home", "draw", "away"].every((o) => priceOf(p, "1X2", o) !== null))
      .map(([id]) => id),
  );
  return heroFixtures(candidates, priced);
}

export const Route = createFileRoute("/")({
  loader: async () => {
    // Never rejects: a failed or slow answer counts as closed.
    const arenaSports = openArenaSports();
    const arenaExtras = openArenaExtras();
    const marketFeatures = openMarketFeatures();
    try {
      // PSL first for a South African audience, then by kick-off; the homepage shows four.
      const rows = await fetchUpcomingFixtures({ limit: 80, days: 7 });
      return {
        next: pinPslFirst(rows).slice(0, 4),
        hero: await pickHeroFixtures(rows),
        nextFailed: false,
        now: Date.now(),
        arena: await arenaSports,
        extras: await arenaExtras,
        market: await marketFeatures,
      };
    } catch (error) {
      console.error("home fixtures failed", error);
      return {
        next: [],
        hero: [],
        nextFailed: true,
        now: Date.now(),
        arena: await arenaSports,
        extras: await arenaExtras,
        market: await marketFeatures,
      };
    }
  },
  head: ({ match }) => {
    const t = headT(match.context.locale, "home");
    return {
      meta: [
        { title: t("meta.title") },
        { name: "description", content: t("meta.description") },
        { name: "track360-verify", content: "54fdec1c340705c8771b2ca846c4cf13" },
        { property: "og:title", content: t("meta.title") },
        { property: "og:description", content: t("meta.ogDescription") },
        { property: "og:url", content: "https://puntr.co.za/" },
        { property: "og:locale", content: "en_ZA" },
      ],
      links: [{ rel: "canonical", href: "https://puntr.co.za/" }],
    };
  },
  component: Landing,
});

/** This device's choice to hide the voucher announcement (bump the version when the announcement changes). */
const VOUCHER_DISMISS_KEY = "puntr:home:voucher-banner-dismissed:v1";

const fade = {
  initial: { opacity: 0, y: 18 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-80px" },
  transition: { duration: 0.5 },
};

function Landing() {
  const { t } = useTranslation("home");
  const { t: tu } = useTranslation("updates");
  const navigate = useNavigate();
  const { next, hero, nextFailed, now, arena, extras, market } = Route.useLoaderData();
  const { loading: sessionLoading, isSignedIn } = useSession();
  const ctx = useUserContext();
  // Older emails link to /founding#annual-pass; /founding now redirects home, so send that hash on to the pass.
  useEffect(() => {
    if (window.location.hash === "#annual-pass") {
      void navigate({ to: "/pricing", hash: "annual-pass", replace: true });
    }
  }, [navigate]);
  // Guests get a real match to call (HeroPick). A member's primary button follows the shared context: their next best
  // step (first pick, favourites, last match, leaderboard).
  // Until the context is ready the button is neutral, so it never swaps label after first paint.
  const primary: Omit<NextAction, "key"> & { key: NextAction["key"] | "discover" } = ctx.ready
    ? ctx.next
    : { key: "discover", to: "/discover" };
  const member = isSignedIn && ctx.ready;
  const [isVideoModalOpen, setIsVideoModalOpen] = useState(false);
  const [showVerified, setShowVerified] = useState(true);
  // null until this device's choice is read, so a dismissed banner never flashes back after hydration.
  const [voucherDismissed, setVoucherDismissed] = useState<boolean | null>(null);
  useEffect(() => {
    try {
      setVoucherDismissed(window.localStorage.getItem(VOUCHER_DISMISS_KEY) === "1");
    } catch {
      setVoucherDismissed(false);
    }
  }, []);
  const dismissVoucher = () => {
    setVoucherDismissed(true);
    try {
      window.localStorage.setItem(VOUCHER_DISMISS_KEY, "1");
    } catch {
      // Storage blocked: the banner stays hidden for this visit only.
    }
  };

  const handleCloseVideoModal = () => {
    setIsVideoModalOpen(false);
  };

  return (
    // Visitors who ask for reduced motion get the reveals without movement (same server HTML, no hydration change).
    <MotionConfig reducedMotion="user">
      <div className="mx-auto max-w-[1400px] overflow-x-clip px-4 sm:px-6">
        {/* Hero */}
        <section className="relative isolate grid grid-cols-[minmax(0,1fr)] gap-4 py-4 sm:gap-6 sm:py-10 lg:grid-cols-[1.05fr_1fr] lg:grid-rows-[auto_1fr] lg:gap-x-14 lg:py-16">
          <HeroBackdrop />
          <div className="puntr-rise min-w-0">
            {member && (
              <span className="mb-5 inline-block max-w-full rounded-md bg-primary-soft px-3 py-1.5 text-xs font-bold text-primary">
                {t("hero.eyebrow")}
              </span>
            )}
            <h1 className="text-[clamp(2.4rem,7vw,4.4rem)] leading-[1.02]">
              {t("hero.title1")}
              <br />
              <span className="text-primary">{t("hero.title2")}</span>
            </h1>
            {isSignedIn ? (
              <>
                {member && (
                  <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-muted-foreground sm:text-base">
                    {t(`hero.member.${ctx.segment === "member-active" ? "active" : "onboarding"}`)}
                  </p>
                )}
                <div className="mt-7 flex flex-wrap gap-3">
                  <Button asChild size="lg" className="puntr-sheen h-12 px-6 text-[15px]">
                    <Link
                      to={primary.to as never}
                      params={primary.params as never}
                      search={primary.search as never}
                      {...(primary.hash ? { hash: primary.hash } : {})}
                      onClick={() =>
                        trackEvent("home_hero_primary_cta_clicked", {
                          authenticated: isSignedIn,
                          destination: primary.key,
                        })
                      }
                    >
                      {t(`hero.cta.${primary.key}`)}
                    </Link>
                  </Button>
                  <Button
                    size="lg"
                    variant="outline"
                    className="h-12 px-6 text-[15px]"
                    onClick={() => {
                      trackEvent("home_hero_secondary_cta_clicked", {
                        authenticated: true,
                        destination: "discover",
                      });
                      void navigate({ to: "/discover" });
                    }}
                  >
                    {t("hero.secondary.discover")}
                  </Button>
                </div>
              </>
            ) : (
              <p className="mt-3 max-w-lg text-base leading-relaxed text-muted-foreground sm:mt-4 sm:text-lg">
                {t("hero.guestLede")}
              </p>
            )}
          </div>

          <div className="puntr-rise min-w-0 lg:row-span-2" style={{ ["--i" as string]: 2 }}>
            {!sessionLoading && isSignedIn ? <LiveMatchdayMarquee /> : <HeroPick fixtures={hero} />}
          </div>

          {!isSignedIn && (
            <div className="min-w-0 self-start text-sm">
              <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
                <button
                  type="button"
                  onClick={() => {
                    trackEvent("home_hero_video_clicked", { authenticated: false });
                    setIsVideoModalOpen(true);
                  }}
                  className="inline-flex min-h-11 items-center gap-2 font-semibold text-primary hover:underline"
                >
                  <Play className="size-4" aria-hidden /> {t("hero.watch")}
                </button>
                <span className="inline-flex min-h-11 items-center gap-1.5 text-muted-foreground lg:hidden">
                  {t("hero.haveAccount")}
                  <Link
                    to="/join"
                    search={{ mode: "signin" }}
                    className="font-semibold text-foreground underline underline-offset-4"
                  >
                    {t("hero.cta.signIn")}
                  </Link>
                </span>
              </div>
              <p className="text-muted-foreground">{t("hero.guestFine")}</p>
            </div>
          )}
        </section>

        <LiveNowStrip className="mt-4 sm:mt-6" />

        {!sessionLoading && isSignedIn && <MemberSnapshot className="mt-6 sm:mt-8" />}
        {/* NO PUNT INTENDED.: members only; renders nothing until an issue is live (owner, 19 Dec 2026). */}
        <NpiPromoCard placement="home" className="mt-4 sm:mt-6" />

        {voucherDismissed === false && (
          <motion.section
            {...fade}
            aria-labelledby="home-voucher-title"
            className="relative mt-4 flex flex-col gap-4 overflow-hidden rounded-2xl border border-primary/25 bg-primary/[0.06] p-4 pr-12 sm:mt-5 sm:flex-row sm:items-center sm:justify-between sm:p-5 sm:pr-14"
          >
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-primary">{t("voucher.eyebrow")}</p>
              <h2 id="home-voucher-title" className="mt-1 text-lg font-bold sm:text-xl">
                {t("voucher.title")}
              </h2>
              <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{t("voucher.body")}</p>
            </div>
            <Button asChild className="shrink-0">
              <Link
                to="/rewards"
                onClick={() =>
                  trackEvent("home_feature_card_clicked", { destination: "voucher_banner" })
                }
              >
                {t("voucher.cta")}
              </Link>
            </Button>
            <button
              type="button"
              onClick={dismissVoucher}
              aria-label={t("voucher.dismiss")}
              className="absolute right-3 top-3 grid size-8 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <CloseIcon className="size-4" />
            </button>
          </motion.section>
        )}

        {!isSignedIn && (
          <motion.section
            {...fade}
            className="card-surface relative isolate mt-4 overflow-hidden p-6 sm:mt-6 sm:p-8"
            aria-labelledby="home-steps-title"
          >
            <p className="text-xs font-bold text-primary">{t("join.eyebrow")}</p>
            <h2 id="home-steps-title" className="mt-2 text-2xl sm:text-3xl">
              {t("join.title")}
            </h2>
            <ol className="mt-6 grid gap-4 md:grid-cols-3">
              <li className="rounded-xl border border-border p-4">
                <span className="text-xs font-extrabold text-primary">
                  {t("join.stepLabel", { n: 1 })}
                </span>
                <h3 className="mt-2 text-base font-bold">{t("join.steps.one.title")}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {t("join.steps.one.body")}
                </p>
              </li>
              <li className="rounded-xl border border-border p-4">
                <span className="text-xs font-extrabold text-primary">
                  {t("join.stepLabel", { n: 2 })}
                </span>
                <h3 className="mt-2 text-base font-bold">{t("join.steps.two.title")}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {t("join.steps.two.body")}
                </p>
              </li>
              <li className="rounded-xl border border-border p-4">
                <span className="text-xs font-extrabold text-primary">
                  {t("join.stepLabel", { n: 3 })}
                </span>
                <h3 className="mt-2 text-base font-bold">{t("join.steps.three.title")}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {t("join.steps.three.body")}
                </p>
              </li>
            </ol>
            <Button
              size="lg"
              className="puntr-sheen mt-6 h-12 px-6"
              onClick={() => {
                trackEvent("home_how_it_works_clicked", {
                  authenticated: false,
                  destination: "how-it-works",
                });
                navigate({ to: "/how-it-works" });
              }}
            >
              {t("join.guideCta")}
            </Button>
            <RgNotice variant="compact" className="mt-4" />
          </motion.section>
        )}

        <div className="pt-8 sm:pt-10">
          <MatchdayPrompt placement="home" className="mb-4" />
          <HomePreview />
        </div>
        <section aria-labelledby="home-toolkit-title" className="mt-10 sm:mt-12">
          <div className="max-w-2xl">
            <p className="text-xs font-bold text-primary">{t("toolkit.eyebrow")}</p>
            <h2 id="home-toolkit-title" className="mt-1 text-2xl sm:text-3xl">
              {t("toolkit.title")}
            </h2>
            <p className="mt-2 text-sm text-muted-foreground sm:text-base">{t("toolkit.body")}</p>
          </div>
          <div className="mt-5 grid gap-4 empty:hidden md:grid-cols-2 xl:grid-cols-3">
            <PuntAiPromo compact />
            <PuntPicksPromo compact />
            <PuntPointsPromo compact />
          </div>
        </section>

        {/* What just went live and what is next, from the same list as the roadmap (src/lib/puntr-updates.ts). */}
        <section aria-labelledby="home-updates-title" className="mt-10 sm:mt-12">
          <h2 id="home-updates-title" className="text-2xl sm:text-3xl">
            {tu("newTitle")}
          </h2>
          <p className="mt-2 text-sm text-muted-foreground sm:text-base">{tu("newLead")}</p>
          <div className="mt-5 grid items-stretch gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
            <NewOnPuntr
              now={now}
              arena={arena}
              extras={extras}
              market={market}
              place="home"
              limit={6}
            />
            <div className="stage relative isolate flex flex-col overflow-hidden rounded-[1.75rem] p-5 sm:p-6">
              <PitchLines />
              <h3 className="mb-4 text-xl text-white">{tu("comingTitle")}</h3>
              <ComingUp now={now} arena={arena} place="home" limit={3} />
              <Button asChild className="mt-4 w-full sm:w-fit">
                <Link
                  to="/roadmap"
                  onClick={() =>
                    trackEvent("home_feature_card_clicked", { destination: "roadmap" })
                  }
                >
                  {tu("roadmapCta")}
                </Link>
              </Button>
            </div>
          </div>
        </section>

        <HomeMatchday fixtures={next} failed={nextFailed} />
        <PslHubBanner placement="home" className="mt-6" />

        <div className="mt-12">
          <BadgeMarquee label={t("marquee")} />
        </div>
        {/* Guests only: members already know why a locked record matters. */}
        {!isSignedIn && (
          <>
            {/* Five-second proof: compare unverified claims with Puntr’s locked record. */}
            <motion.section
              {...fade}
              className="card-surface mt-4 p-5 sm:p-8"
              aria-labelledby="proof-demo-title"
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="text-xs font-bold text-primary">{t("proof.eyebrow")}</p>
                  <h2 id="proof-demo-title" className="mt-2 text-2xl">
                    {t("proof.title")}
                  </h2>
                  <p className="mt-1 max-w-xl text-sm text-muted-foreground">{t("proof.body")}</p>
                </div>
                <div className="grid grid-cols-2 gap-2" role="group" aria-label={t("proof.choose")}>
                  <button
                    type="button"
                    aria-pressed={!showVerified}
                    onClick={() => setShowVerified(false)}
                    className={
                      "min-h-10 rounded-lg border px-3 text-xs font-semibold " +
                      (!showVerified
                        ? "border-foreground bg-muted"
                        : "border-border text-muted-foreground")
                    }
                  >
                    {t("proof.traditional")}
                  </button>
                  <button
                    type="button"
                    aria-pressed={showVerified}
                    onClick={() => setShowVerified(true)}
                    className={
                      "min-h-10 rounded-lg border px-3 text-xs font-semibold " +
                      (showVerified
                        ? "border-primary bg-primary-soft text-primary"
                        : "border-border text-muted-foreground")
                    }
                  >
                    {t("proof.verified")}
                  </button>
                </div>
              </div>
              <div className="mt-5 rounded-xl border p-5" aria-live="polite">
                <p className="text-sm font-bold">
                  {showVerified ? t("proof.verifiedTitle") : t("proof.traditionalTitle")}
                </p>
                <ul className="mt-4 grid gap-3 sm:grid-cols-3">
                  {(showVerified
                    ? (["v.locked", "v.graded", "v.public"] as const)
                    : (["t.editable", "t.deleted", "t.roi"] as const)
                  ).map((k) => (
                    <li key={k} className="text-sm">
                      <strong className="block">{t(`proof.${k}.title`)}</strong>
                      <span className="text-xs text-muted-foreground">{t(`proof.${k}.body`)}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <p className="mt-3 text-sm text-muted-foreground">
                {t("proof.fine")}{" "}
                <Link to="/verify" className="font-semibold text-primary hover:underline">
                  {t("proof.check")}
                </Link>
              </p>
            </motion.section>

            {/* Why a locked record matters */}
            <motion.section {...fade} className="mt-6 grid gap-4 md:grid-cols-3">
              {(["stamped", "noEdits", "public"] as const).map((k) => (
                <div key={k} className="card-surface card-interactive flex gap-3 p-5">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
                    <Check className="size-4" aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block text-sm font-semibold">{t(`why.${k}.title`)}</span>
                    <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
                      {t(`why.${k}.body`)}
                    </span>
                  </span>
                </div>
              ))}
            </motion.section>
          </>
        )}

        <MiniLeaguesPromo />
        <TheGoodSportPromo compact={isSignedIn} />

        {/* Newsroom, then the bookmaker logo wall below it (owner, 27 Nov 2026). */}
        <LatestFromPuntr />
        <div className="section-y">
          <AffiliateBanner label="homepage" />
        </div>

        {/* Platforms */}
        {SHOW_BOOKMAKER_WALL && !isSignedIn && (
          <motion.section {...fade} className="section-y text-center">
            <h2 className="text-3xl">{t("platforms.title")}</h2>
            <p className="mx-auto mt-2 max-w-xl text-sm text-muted-foreground">
              {t("platforms.body")}
            </p>
            <div className="mt-8">
              <PlatformRail />
            </div>
            <div className="mx-auto mt-5 max-w-3xl text-left">
              <BookmakerIndependenceNotice compact />
            </div>
            <p className="mt-3 text-xs text-muted-foreground">{t("platforms.fine")}</p>
            <RgNotice variant="compact" className="mt-1" />
          </motion.section>
        )}

        {isVideoModalOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t("hero.watch")}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
            onClick={handleCloseVideoModal}
            onKeyDown={(e) => {
              if (e.key === "Escape") handleCloseVideoModal();
            }}
          >
            <div className="relative w-full max-w-sm" onClick={(e) => e.stopPropagation()}>
              <button
                autoFocus
                onClick={handleCloseVideoModal}
                className="absolute -top-10 right-0 text-white transition-colors hover:text-primary"
                aria-label={t("video.close")}
              >
                <CloseIcon className="size-8" />
              </button>
              <div className="relative overflow-hidden rounded-xl bg-black shadow-2xl">
                <YouTubeShort />
              </div>
            </div>
          </div>
        )}
      </div>
    </MotionConfig>
  );
}

/**
 * Guests get the illustrative preview (zero-risk look at fixtures, results and the leaderboard). Signed-in members
 * get their own Matchday card instead: they no longer need an introduction to what a fixture looks like.
 */
function HomePreview() {
  // Server HTML and first paint show the guest preview (crawlable); members switch once the session loads.
  const { user } = useSession();
  return user ? <MatchdayWidget userId={user.id} /> : <IllustrativeFixtures />;
}
