import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Link2, Share2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { EmptyState } from "@/components/empty-state";
import { ScorePicks } from "@/components/leagues/score-picks";
import { ReferralOfferCard } from "@/components/growth/referral-offer-card";
import { AppShell } from "@/components/layout/app-shell";
import { RgNotice } from "@/components/rg-notice";
import { useSession } from "@/components/session";
import { ShareCardButton } from "@/components/growth/share-card-button";
import { LeagueTable } from "@/components/leagues/league-table";
import { DeleteLeague } from "@/components/leagues/delete-league";
import { PoolCaptainPanel } from "@/components/leagues/pool-captain-panel";
import { HELPLINE_DISPLAY } from "@/components/rg-notice";
import { Button } from "@/components/ui/button";
import { trackEvent } from "@/lib/analytics";
import { headT } from "@/lib/i18n/head";
import {
  currentWeekStart,
  fetchLeague,
  fetchStandings,
  leagueInviteUrl,
  leagueInviteCardText,
  leagueShareText,
  leagueStandingsShareText,
  DEFAULT_LEAGUE_LIMITS,
  fetchLeagueLimits,
  leagueErrorKey,
  leagueSizeBucket,
  leaveLeague,
  regenerateInvite,
  LEAGUE_BONUS_MIN_MEMBERS,
  showsMemberCount,
  type LeagueRow,
  type LeagueSummary,
} from "@/lib/leagues-data";
import { whatsappUrl } from "@/lib/referral";
import {
  fetchScoreBreakdown,
  scoreLeagueShareText,
  scoreModeOpen,
  setLeagueScoringMode,
  type ScoreBreakdown,
} from "@/lib/score-mode";
import {
  linkForDisplay,
  pickPodium,
  shareCardFileName,
  type ShareCardSpec,
} from "@/lib/share-card";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type View = "week" | "season" | "scores";

export const Route = createFileRoute("/leagues/$leagueId")({
  head: ({ match }) => {
    const t = headT(match.context.locale, "leagues");
    return {
      meta: [{ title: t("meta.leagueTitle") }, { name: "robots", content: "noindex" }],
    };
  },
  component: LeaguePage,
});

function LeaguePage() {
  const { t, i18n } = useTranslation("leagues");
  const { leagueId } = Route.useParams();
  const { user, loading, isAdmin } = useSession();
  const navigate = useNavigate();
  const [league, setLeague] = useState<LeagueSummary | null | undefined>(undefined);
  const [view, setView] = useState<View>("week");
  const [rows, setRows] = useState<LeagueRow[] | null>(null);
  const [breakdown, setBreakdown] = useState<Record<string, ScoreBreakdown>>({});

  useEffect(() => {
    if (!user || !UUID.test(leagueId)) {
      if (!loading) setLeague(null);
      return;
    }
    let live = true;
    fetchLeague(leagueId)
      .then((l) => live && setLeague(l))
      .catch(() => live && setLeague(null));
    return () => {
      live = false;
    };
  }, [leagueId, user, loading]);

  const isScore = league?.scoring_mode === "score";
  const load = useCallback(() => {
    if (view === "scores") return;
    setRows(null);
    const week = view === "week" ? currentWeekStart() : undefined;
    fetchStandings(leagueId, week)
      .then(setRows)
      .catch((e: unknown) => {
        console.error("standings failed", e);
        setRows([]);
      });
    if (isScore) {
      fetchScoreBreakdown(leagueId, week)
        .then((list) => setBreakdown(Object.fromEntries(list.map((b) => [b.user_id, b]))))
        .catch(() => setBreakdown({}));
    }
  }, [leagueId, view, isScore]);

  useEffect(() => {
    if (league) load();
  }, [league, load]);

  // Co-captains carry the title beside their name. Members can already read their own league's member rows.
  const [coCaptains, setCoCaptains] = useState<string[]>([]);
  useEffect(() => {
    let live = true;
    void supabase
      .from("league_members")
      .select("user_id")
      .eq("league_id", leagueId)
      .eq("role", "co_captain")
      .is("left_at", null)
      .then(({ data }) => live && setCoCaptains((data ?? []).map((m) => m.user_id)));
    return () => {
      live = false;
    };
  }, [leagueId]);
  const coCaptainTag = (id: string) =>
    coCaptains.includes(id) && (
      <span className="rounded-full bg-sun px-2 py-0.5 text-xs font-semibold text-sun-ink">
        {t("page.coCaptain")}
      </span>
    );

  const [bonusLeagues, setBonusLeagues] = useState(DEFAULT_LEAGUE_LIMITS.bonusMaxLeagues);
  useEffect(() => {
    let live = true;
    fetchLeagueLimits()
      .then((l) => live && setBonusLeagues(l.bonusMaxLeagues))
      .catch(() => {
        /* the default is shown */
      });
    return () => {
      live = false;
    };
  }, []);

  // Once per league opened: how big the leagues people look at are (a size band, never a name or member).
  const sizeBucket = league ? leagueSizeBucket(league.members) : null;
  useEffect(() => {
    if (sizeBucket) trackEvent("league_size_bucket", { bucket: sizeBucket });
  }, [leagueId, sizeBucket]);

  if (league === undefined) {
    return (
      <AppShell>
        <div className="h-40 animate-pulse rounded-xl bg-muted" />
      </AppShell>
    );
  }
  if (league === null) {
    return (
      <AppShell>
        <EmptyState
          art="podium"
          title={t("page.missing")}
          body={t("page.missingBody")}
          action={
            <Button asChild>
              <Link to="/leagues">{t("page.back")}</Link>
            </Button>
          }
        />
      </AppShell>
    );
  }

  const url = leagueInviteUrl(league.invite_code);
  const isCaptain = user?.id === league.owner_id;
  const showCount = showsMemberCount(league.members);
  const ranked = (rows ?? []).filter((r) => r.ranked);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      toast.success(t("page.copied"));
      trackEvent("league_invite_shared", { channel: "copy" });
    } catch {
      toast.error(t("errors.generic"));
    }
  }

  function cardChrome() {
    return {
      tagline: t("card.tagline"),
      legal: t("card.legal", { helpline: HELPLINE_DISPLAY }),
    };
  }

  function buildInviteCard(): ShareCardSpec {
    return {
      kind: "invite",
      ...cardChrome(),
      heading: t("card.inviteHeading"),
      leagueName: league!.name,
      slots: showCount
        ? t("card.slots", { count: league!.members, max: league!.max_members })
        : null,
      linkDisplay: linkForDisplay(url),
      cta: t("card.cta"),
    };
  }

  function buildStandingsCard(): ShareCardSpec {
    const podium = pickPodium(rows ?? [], user?.id, {
      points: (n) => t("card.points", { count: n }),
      detail: (a) => (isScore ? t("mode.badge") : t("card.accuracy", { pct: a })),
    });
    const weekly = view === "week";
    const date = new Date(`${currentWeekStart()}T12:00:00Z`).toLocaleDateString(
      i18n.language.startsWith("af") ? "af-ZA" : "en-ZA",
      { day: "numeric", month: "short", timeZone: "UTC" },
    );
    return {
      kind: "standings",
      ...cardChrome(),
      leagueName: league!.name,
      heading: weekly ? t("card.standingsWeek") : t("card.standingsSeason"),
      period: weekly ? t("card.periodWeek", { date }) : t("card.periodSeason"),
      top: podium.top,
      you:
        podium.viewerRank !== null && podium.viewerPoints !== null
          ? t("card.you", { rank: podium.viewerRank, points: podium.viewerPoints })
          : null,
      empty: t("card.empty"),
      linkDisplay: linkForDisplay(url),
    };
  }

  async function rotate() {
    try {
      await regenerateInvite(league!.id);
      setLeague(await fetchLeague(league!.id));
      toast.success(t("page.rotated"));
    } catch {
      toast.error(t("errors.generic"));
    }
  }

  async function switchScoring() {
    if (!league) return;
    const next = league.scoring_mode === "score" ? "markets" : "score";
    try {
      await setLeagueScoringMode(league.id, next);
      setLeague(await fetchLeague(league.id));
      setView("week");
      toast.success(t("settings.done"));
      trackEvent("league_scoring_changed", { scoring_mode: next });
    } catch (err) {
      toast.error(t(`errors.${leagueErrorKey(err instanceof Error ? err.message : "")}`));
    }
  }

  async function leave() {
    try {
      await leaveLeague(league!.id);
      trackEvent("league_left");
      void navigate({ to: "/leagues" });
    } catch {
      toast.error(t("errors.generic"));
    }
  }

  return (
    <AppShell>
      <header className="mb-5">
        <div className="flex items-center justify-between gap-3">
          <Link
            to="/leagues"
            className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" aria-hidden /> {t("page.back")}
          </Link>
          <a
            href="#invite-title"
            className="inline-flex h-11 items-center rounded-full bg-sun px-5 text-sm font-bold text-sun-ink hover:brightness-95"
          >
            {t("page.invite")}
          </a>
        </div>
        <h1 className="mt-3 text-4xl leading-none sm:text-6xl">{league.name}</h1>
        <p className="mt-3 text-base text-muted-foreground">
          {showCount
            ? t("page.sub", { count: league.members, max: league.max_members })
            : t("page.subNew")}
          {isScore
            ? `. ${t("mode.badge")}${league.competitions?.length ? `: ${league.competitions.join(", ")}` : ""}`
            : ""}
        </p>
      </header>

      <div className="mb-3 flex gap-2" role="tablist" aria-label={t("page.view")}>
        {(isScore ? (["scores", "week", "season"] as const) : (["week", "season"] as const)).map(
          (v) => (
            <button
              key={v}
              type="button"
              role="tab"
              aria-selected={view === v}
              onClick={() => setView(v)}
              className={cn(
                "h-11 rounded-full px-5 text-sm font-semibold transition-colors",
                view === v ? "bg-foreground text-background" : "bg-card hover:bg-primary-soft",
              )}
            >
              {v === "scores" ? t("scores.tab") : t(`page.${v}`)}
            </button>
          ),
        )}
      </div>

      {view === "scores" ? (
        <ScorePicks leagueId={league.id} initialWeek={currentWeekStart()} />
      ) : rows === null ? (
        <div className="h-40 animate-pulse rounded-xl bg-muted" />
      ) : (
        <LeagueTable
          league={league}
          rows={rows}
          breakdown={breakdown}
          userId={user?.id}
          tag={coCaptainTag}
        />
      )}
      {view !== "scores" && rows !== null && ranked.length > 0 && (
        <div className="mt-4">
          <ShareCardButton
            build={buildStandingsCard}
            label={t("card.label")}
            text={leagueStandingsShareText(league.name, league.invite_code)}
            fileName={shareCardFileName("standings", league.name)}
            onShared={(method) =>
              trackEvent("league_invite_shared", {
                channel: method === "native" ? "standings_card" : "standings_card_saved",
              })
            }
          >
            {t("page.shareStandingsCard")}
          </ShareCardButton>
        </div>
      )}
      {view !== "scores" && (
        <p className="mt-3 text-xs text-muted-foreground">
          {isScore ? t("scores.rules") : t("page.rules")}
        </p>
      )}

      <div className="mt-8" />
      <ReferralOfferCard leagueId={league.id} className="mb-6" />

      <section className="mb-6 rounded-[1.375rem] bg-card p-5" aria-labelledby="invite-title">
        <h2 id="invite-title" className="scroll-mt-28 text-xl">
          {t("page.invite")}
        </h2>
        <p className="mt-1 break-all text-sm text-muted-foreground tnum">{url}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            asChild
            onClick={() => trackEvent("league_invite_shared", { channel: "whatsapp" })}
          >
            <a
              href={whatsappUrl(
                isScore
                  ? scoreLeagueShareText(league.name, url)
                  : leagueShareText(league.name, league.invite_code),
              )}
              target="_blank"
              rel="noreferrer"
            >
              <Share2 className="size-4" aria-hidden /> {t("page.whatsapp")}
            </a>
          </Button>
          <Button variant="outline" onClick={() => void copy()}>
            <Link2 className="size-4" aria-hidden /> {t("page.copy")}
          </Button>
          <ShareCardButton
            build={buildInviteCard}
            label={t("card.label")}
            text={leagueInviteCardText(league.name, league.invite_code)}
            fileName={shareCardFileName("invite", league.name)}
            onShared={(method) =>
              trackEvent("league_invite_shared", {
                channel: method === "native" ? "invite_card" : "invite_card_saved",
              })
            }
          >
            {t("page.shareInviteCard")}
          </ShareCardButton>
          {isCaptain && (
            <Button variant="ghost" onClick={() => void rotate()}>
              {t("page.rotate")}
            </Button>
          )}
        </div>
      </section>

      <p className="mb-6 text-sm leading-relaxed text-muted-foreground">
        {league.members >= LEAGUE_BONUS_MIN_MEMBERS
          ? t("page.bonusOn")
          : showCount
            ? t("page.bonusInvite", { count: LEAGUE_BONUS_MIN_MEMBERS - league.members })
            : t("page.bonusNew", { count: LEAGUE_BONUS_MIN_MEMBERS })}{" "}
        {t("page.bonusCap", { count: bonusLeagues })} {t("page.privacy")}
      </p>

      {isCaptain && (
        <PoolCaptainPanel
          leagueId={league.id}
          leagueName={league.name}
          inviteCode={league.invite_code}
          maxMembers={league.max_members}
        />
      )}

      {isCaptain && league.starts_at && (isScore || scoreModeOpen(isAdmin)) && (
        <section className="card-surface mt-6 p-5" aria-labelledby="scoring-title">
          <h2 id="scoring-title" className="text-base">
            {t("settings.title")}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {t(isScore ? "mode.scoreBody" : "mode.marketsBody")}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">{t("settings.body")}</p>
          <Button variant="outline" className="mt-3" onClick={() => void switchScoring()}>
            {isScore ? t("settings.toMarkets") : t("settings.toScore")}
          </Button>
        </section>
      )}

      {isCaptain && !league.public_key && <DeleteLeague league={league} />}

      {!isCaptain && (
        <Button variant="ghost" className="mt-6" onClick={() => void leave()}>
          {t("page.leave")}
        </Button>
      )}
      <RgNotice variant="compact" className="mt-8" />
    </AppShell>
  );
}
