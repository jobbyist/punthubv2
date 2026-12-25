import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { PslSeasonLeagueCard } from "@/components/competitions/psl-season-league";
import { useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { GiveawayHowItWorks } from "@/components/growth/giveaway-how-it-works";
import { GiveawayWinCard } from "@/components/growth/giveaway-win-card";
import { MiniLeaguesPromo } from "@/components/growth/mini-leagues-promo";

import { EmptyState } from "@/components/empty-state";
import { LeagueCard, LeagueCodeButton, useLeaguePlaces } from "@/components/leagues/league-cards";
import { BringPoolButton } from "@/components/leagues/bring-pool";
import { FeatureHero } from "@/components/feature/feature-hero";
import { MiniLeaguesLogo } from "@/components/feature/feature-logo";
import { AppShell } from "@/components/layout/app-shell";
import { RgNotice } from "@/components/rg-notice";
import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { trackEvent } from "@/lib/analytics";
import { headT } from "@/lib/i18n/head";
import {
  createLeague,
  DEFAULT_LEAGUE_LIMITS,
  fetchLeagueLimits,
  fetchMyLeagues,
  leagueErrorKey,
  LEAGUE_SEASONS,
  trackLeagueLimitHit,
  type LeagueLimits,
  type LeagueSeason,
  type LeagueSummary,
} from "@/lib/leagues-data";
import {
  fetchUpcomingCompetitions,
  scoreModeOpen,
  SCORE_DEFAULT_COMPETITION,
  SCORE_MAX_COMPETITIONS,
  SCORING_MODES,
  type ScoringMode,
} from "@/lib/score-mode";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/leagues/")({
  head: ({ match }) => {
    const t = headT(match.context.locale, "leagues");
    return {
      links: [{ rel: "canonical", href: "https://puntr.co.za/leagues" }],
      meta: [
        { title: t("meta.title") },
        { name: "description", content: t("meta.description") },
        { property: "og:title", content: t("meta.title") },
        { property: "og:description", content: t("meta.description") },
      ],
    };
  },
  component: LeaguesHub,
});

function LeaguesHub() {
  const { t } = useTranslation("leagues");
  const { t: tp } = useTranslation("pools");
  const { user, loading, isAdmin } = useSession();
  const navigate = useNavigate();
  const modeOpen = scoreModeOpen(isAdmin);
  const [leagues, setLeagues] = useState<LeagueSummary[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [name, setName] = useState("");
  const [season, setSeason] = useState<LeagueSeason>("ongoing");
  const [busy, setBusy] = useState(false);
  /** The form is folded away on phones until "Start a league" is tapped. */
  const [starting, setStarting] = useState(false);
  const [mode, setMode] = useState<ScoringMode>("markets");
  const [comps, setComps] = useState<string[]>([SCORE_DEFAULT_COMPETITION]);
  const [compOptions, setCompOptions] = useState<string[] | null>(null);
  const [limits, setLimits] = useState<LeagueLimits>(DEFAULT_LEAGUE_LIMITS);

  const places = useLeaguePlaces(leagues, user?.id);
  // The lead is about the league the member is closest to the top of.
  const best = (leagues ?? [])
    .flatMap((l) => (places[l.id]?.rank ? [{ l, p: places[l.id]! }] : []))
    .sort((a, b) => a.p.rank! - b.p.rank! || a.p.gap - b.p.gap)[0];
  const lead = !best
    ? t("heroLead")
    : best.p.rank === 1
      ? t("hub.leadYou", { league: best.l.name })
      : best.p.gap > 0
        ? `${t("hub.leadGap", { leader: best.p.leader?.username, league: best.l.name, count: best.p.gap })} ${t("hub.lead")}`
        : `${t("hub.lead")} ${t("hub.body")}`;

  useEffect(() => {
    if (!user || !modeOpen || mode !== "score" || compOptions !== null) return;
    let live = true;
    fetchUpcomingCompetitions()
      .then((list) => {
        if (!live) return;
        const all = list.includes(SCORE_DEFAULT_COMPETITION)
          ? list
          : [SCORE_DEFAULT_COMPETITION, ...list];
        setCompOptions(all);
      })
      .catch(() => live && setCompOptions([SCORE_DEFAULT_COMPETITION]));
    return () => {
      live = false;
    };
  }, [user, modeOpen, mode, compOptions]);

  function toggleComp(name: string) {
    setComps((cur) =>
      cur.includes(name)
        ? cur.filter((c) => c !== name)
        : cur.length >= SCORE_MAX_COMPETITIONS
          ? cur
          : [...cur, name],
    );
  }

  useEffect(() => {
    let live = true;
    fetchLeagueLimits()
      .then((l) => live && setLimits(l))
      .catch((e: unknown) => console.error("league limits failed", e));
    return () => {
      live = false;
    };
  }, [user, leagues]);

  useEffect(() => {
    if (!user) {
      setLeagues(null);
      return;
    }
    let live = true;
    fetchMyLeagues()
      .then((l) => live && setLeagues(l))
      .catch((e: unknown) => {
        console.error("leagues failed", e);
        if (live) setFailed(true);
      });
    return () => {
      live = false;
    };
  }, [user]);

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    const clean = name.trim();
    if (clean.length < 3 || clean.length > 30 || busy) return;
    const scoring: ScoringMode = modeOpen ? mode : "markets";
    if (scoring === "score" && comps.length === 0) {
      toast.error(t("errors.competitions"));
      return;
    }
    setBusy(true);
    try {
      const id = await createLeague(
        clean,
        season,
        scoring,
        scoring === "score" ? comps : undefined,
      );
      trackEvent("league_created", {
        season,
        scoring_mode: scoring,
        ...(scoring === "score" ? { competitions: comps.length } : {}),
      });
      void navigate({ to: "/leagues/$leagueId", params: { leagueId: id } });
    } catch (err) {
      const key = leagueErrorKey(err instanceof Error ? err.message : "");
      trackLeagueLimitHit(key, "create");
      toast.error(t(`errors.${key}`));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell>
      <FeatureHero
        logo={<MiniLeaguesLogo onInk className="text-2xl sm:text-3xl" />}
        title={t("heroTitle")}
        lead={lead}
      />

      {!loading && !user ? (
        <EmptyState
          art="podium"
          title={t("signedOut.title")}
          body={t("signedOut.body")}
          action={
            <Button asChild>
              <Link to="/join" search={{ next: "/leagues" }}>
                {t("signedOut.cta")}
              </Link>
            </Button>
          }
        />
      ) : (
        <div className="mb-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <section aria-labelledby="my-leagues">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="my-leagues" className="text-lg">
                {t("mine.title")}
              </h2>
              {limits.membershipsUsed !== null && (
                <p className="text-sm text-muted-foreground tnum">
                  {t("mine.usage", { count: limits.membershipsUsed, max: limits.maxMemberships })}
                </p>
              )}
            </div>
            {failed ? (
              <EmptyState art="podium" title={t("errors.generic")} body="" />
            ) : leagues === null ? (
              <div className="h-28 animate-pulse rounded-xl bg-muted" />
            ) : leagues.length === 0 ? (
              <EmptyState art="podium" title={t("mine.empty")} body={t("mine.emptyBody")} />
            ) : (
              <ul className="grid gap-3">
                {leagues.map((l, i) => (
                  <LeagueCard key={l.id} league={l} place={places[l.id]} index={i} />
                ))}
              </ul>
            )}
            <div className="mt-6 rounded-[1.375rem] bg-card p-5">
              <h2 className="text-xl font-extrabold">{t("hub.start")}</h2>
              <p className="mt-1 text-base text-muted-foreground">{t("hub.startBody")}</p>
              <div className="mt-4 flex gap-3">
                <Button
                  type="button"
                  className="h-13 flex-1 rounded-2xl text-base"
                  aria-expanded={starting}
                  aria-controls="create-league"
                  onClick={() => {
                    setStarting(true);
                    window.setTimeout(() => document.getElementById("league-name")?.focus(), 50);
                  }}
                >
                  {t("hub.startCta")}
                </Button>
                <LeagueCodeButton />
              </div>
            </div>
          </section>

          <form
            id="create-league"
            onSubmit={onCreate}
            className={cn("h-fit rounded-[1.375rem] bg-card p-5 lg:block", !starting && "hidden")}
            aria-labelledby="create-title"
          >
            <h2 id="create-title" className="text-lg">
              {t("create.title")}
            </h2>
            <label htmlFor="league-name" className="mt-4 block text-sm font-semibold">
              {t("create.name")}
            </label>
            <Input
              id="league-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("create.placeholder")}
              minLength={3}
              maxLength={30}
              required
              className="mt-1 h-12 scroll-mt-28 rounded-2xl"
            />
            <fieldset className="mt-4">
              <legend className="text-sm font-semibold">{t("create.season")}</legend>
              <div className="mt-2 grid gap-2">
                {LEAGUE_SEASONS.map((s) => (
                  <label key={s} className="flex items-center gap-2 text-sm">
                    <input
                      type="radio"
                      name="season"
                      value={s}
                      checked={season === s}
                      onChange={() => setSeason(s)}
                    />
                    {t(`season.${s === "festive-2026" ? "festiveLong" : "ongoingLong"}`)}
                  </label>
                ))}
              </div>
            </fieldset>
            {modeOpen && (
              <fieldset className="mt-4">
                <legend className="text-sm font-semibold">{t("mode.legend")}</legend>
                <div className="mt-2 grid gap-2">
                  {SCORING_MODES.map((m) => (
                    <label
                      key={m}
                      className={cn(
                        "flex cursor-pointer gap-2 rounded-2xl border p-3 text-sm",
                        mode === m ? "border-primary bg-primary-soft" : "border-border",
                      )}
                    >
                      <input
                        type="radio"
                        name="scoring"
                        value={m}
                        checked={mode === m}
                        onChange={() => {
                          setMode(m);
                          trackEvent("score_mode_selected", { scoring_mode: m });
                        }}
                        className="mt-0.5"
                      />
                      <span>
                        <span className="block font-semibold">
                          {t(m === "score" ? "mode.score" : "mode.markets")}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          {t(m === "score" ? "mode.scoreBody" : "mode.marketsBody")}
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            {modeOpen && mode === "score" && (
              <fieldset className="mt-4">
                <legend className="text-sm font-semibold">{t("mode.competitions")}</legend>
                <p className="mt-1 text-xs text-muted-foreground">{t("mode.competitionsHint")}</p>
                {compOptions === null ? (
                  <div className="mt-2 h-16 animate-pulse rounded bg-muted" />
                ) : (
                  <div className="mt-2 grid max-h-56 gap-1.5 overflow-y-auto">
                    {compOptions.map((c) => (
                      <label key={c} className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={comps.includes(c)}
                          disabled={!comps.includes(c) && comps.length >= SCORE_MAX_COMPETITIONS}
                          onChange={() => toggleComp(c)}
                        />
                        {c}
                      </label>
                    ))}
                  </div>
                )}
                <p className="mt-2 text-xs text-muted-foreground">{t("scores.leagueOnly")}</p>
              </fieldset>
            )}
            <Button
              type="submit"
              className="mt-5 h-13 w-full rounded-2xl text-base"
              disabled={
                busy ||
                name.trim().length < 3 ||
                (modeOpen && mode === "score" && comps.length === 0)
              }
            >
              {t("create.cta")}
            </Button>
            <p className="mt-3 text-xs text-muted-foreground">
              {t("create.limit", {
                count: limits.maxMemberships,
                captain: limits.maxCaptained,
                members: limits.defaultMaxMembers,
              })}
            </p>
            <BringPoolButton
              surface="leagues_create"
              variant="link"
              size="sm"
              className="mt-2 h-auto whitespace-normal px-0 text-left text-xs"
            >
              {tp("hub.link")}
            </BringPoolButton>
          </form>
        </div>
      )}

      <MiniLeaguesPromo variant="page" />
      <GiveawayWinCard />
      <GiveawayHowItWorks />
      <PslSeasonLeagueCard placement="leagues" showTable={false} className="mb-8" />

      <section
        className="card-surface mb-8 flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6"
        aria-labelledby="bring-pool-hub"
      >
        <div className="max-w-xl">
          <h2 id="bring-pool-hub" className="text-lg">
            {tp("hub.title")}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">{tp("hub.body")}</p>
        </div>
        <BringPoolButton surface="leagues_hub" />
      </section>

      <section className="card-surface mb-8 p-5 sm:p-6" aria-labelledby="league-how">
        <h2 id="league-how" className="text-lg">
          {t("how.title")}
        </h2>
        <ol className="mt-4 grid gap-3 sm:grid-cols-2">
          {(["s1", "s2", "s3", "s4"] as const).map((k, i) => (
            <li key={k} className="flex gap-3 text-sm text-muted-foreground">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                {i + 1}
              </span>
              <span>
                {t(`how.${k}`, { count: limits.maxMemberships, members: limits.defaultMaxMembers })}
              </span>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-sm text-muted-foreground">{t("how.scoring")}</p>
      </section>

      <RgNotice variant="compact" className="mt-8" />
    </AppShell>
  );
}
