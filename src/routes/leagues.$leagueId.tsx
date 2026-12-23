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
  MIN_PICKS_TO_RANK,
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
      <span className="ml-2 rounded-md bg-primary/10 px-1.5 py-0.5 text-xs font-semibold text-primary">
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
  const ranked = (rows ?? []).filter((r) => r.ranked);
  const building = (rows ?? []).filter((r) => !r.ranked);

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
      slots: t("card.slots", { count: league!.members, max: league!.max_members }),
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
      <Link
        to="/leagues"
        className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden /> {t("page.back")}
      </Link>
      <header className="mb-6">
        <h1 className="text-2xl sm:text-3xl">{league.name}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("page.sub", { count: league.members, max: league.max_members })}
          {isScore
            ? ` · ${t("mode.badge")}${league.competitions?.length ? `: ${league.competitions.join(", ")}` : ""}`
            : ""}
        </p>
        <p className="mt-2 text-sm">
          {league.members >= LEAGUE_BONUS_MIN_MEMBERS
            ? t("page.bonusOn")
            : t("page.bonusInvite", { count: LEAGUE_BONUS_MIN_MEMBERS - league.members })}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {t("page.bonusCap", { count: bonusLeagues })} {t("page.privacy")}
        </p>
      </header>

      <ReferralOfferCard leagueId={league.id} className="mb-6" />

      <section className="card-surface mb-6 p-5" aria-labelledby="invite-title">
        <h2 id="invite-title" className="text-base">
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

      {isCaptain && (
        <PoolCaptainPanel
          leagueId={league.id}
          leagueName={league.name}
          inviteCode={league.invite_code}
          maxMembers={league.max_members}
        />
      )}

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
                "border px-3 py-1.5 text-sm font-semibold",
                view === v
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border text-muted-foreground hover:text-foreground",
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
        <div className="card-surface overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs uppercase text-muted-foreground">
                <th className="px-4 py-2">{t("table.rank")}</th>
                <th className="px-4 py-2">{t("table.member")}</th>
                <th className="px-4 py-2 text-right">
                  {isScore ? t("table.exactResult") : t("table.correct")}
                </th>
                <th className="px-4 py-2 text-right">{t("table.accuracy")}</th>
                <th className="px-4 py-2 text-right">{t("table.points")}</th>
              </tr>
            </thead>
            <tbody>
              {ranked.map((r, i) => (
                <tr key={r.user_id} className="border-b border-border last:border-0">
                  <td className="px-4 py-2 font-bold tnum">{i + 1}</td>
                  <td className="px-4 py-2">
                    <Link
                      to="/u/$username"
                      params={{ username: r.username }}
                      className="rounded-md hover:text-primary hover:underline"
                    >
                      @{r.username}
                    </Link>
                    {coCaptainTag(r.user_id)}
                  </td>
                  <td className="px-4 py-2 text-right tnum">
                    {isScore
                      ? `${breakdown[r.user_id]?.exact ?? 0} / ${r.correct}`
                      : `${r.correct}/${r.picks_settled}`}
                  </td>
                  <td className="px-4 py-2 text-right tnum">{r.accuracy}%</td>
                  <td className="px-4 py-2 text-right font-bold tnum">{r.points}</td>
                </tr>
              ))}
              {building.map((r) => (
                <tr
                  key={r.user_id}
                  className="border-b border-border text-muted-foreground last:border-0"
                >
                  <td className="px-4 py-2">-</td>
                  <td className="px-4 py-2">
                    <Link
                      to="/u/$username"
                      params={{ username: r.username }}
                      className="rounded-md hover:text-primary hover:underline"
                    >
                      @{r.username}
                    </Link>
                    {coCaptainTag(r.user_id)}
                  </td>
                  <td className="px-4 py-2 text-right tnum" colSpan={3}>
                    {t(isScore ? "table.buildingScores" : "table.building", {
                      count: r.picks_settled,
                      min: MIN_PICKS_TO_RANK,
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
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

      {!isCaptain && (
        <Button variant="ghost" className="mt-6" onClick={() => void leave()}>
          {t("page.leave")}
        </Button>
      )}
      <RgNotice variant="compact" className="mt-8" />
    </AppShell>
  );
}
