import { Link } from "@tanstack/react-router";
import { Check, Trophy, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { RgNotice } from "@/components/rg-notice";
import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import { trackEvent } from "@/lib/analytics";
import { PSL_PUBLIC_LEAGUE } from "@/lib/competitions/directory";
import {
  fetchPublicLeague,
  fetchPublicLeagueStandings,
  type PublicLeague,
  type PublicLeagueRow,
} from "@/lib/competitions/hub-data";
import { formatDate } from "@/lib/format";
import { fetchMyLeagues, joinLeague, leagueErrorKey } from "@/lib/leagues-data";
import { cn } from "@/lib/utils";

/** Loads the public PSL season league and whether the signed-in member is already in it (their league id). */
export function usePslSeasonLeague() {
  const { isSignedIn, loading } = useSession();
  const [league, setLeague] = useState<PublicLeague | null>(null);
  const [memberOf, setMemberOf] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (loading) return;
    let live = true;
    void (async () => {
      const l = await fetchPublicLeague(PSL_PUBLIC_LEAGUE).catch(() => null);
      let mine: string | null = null;
      if (l && isSignedIn)
        mine =
          (await fetchMyLeagues().catch(() => [])).find((x) => x.invite_code === l.invite_code)
            ?.id ?? null;
      if (!live) return;
      setLeague(l);
      setMemberOf(mine);
      setReady(true);
    })();
    return () => {
      live = false;
    };
  }, [loading, isSignedIn]);

  return { league, memberOf, setMemberOf, ready, isSignedIn };
}

/**
 * The public, season-long PSL Mini-League: free, open to every 18+ member, Betway Premiership picks only, scored like
 * every Mini-League. Shows the member count, the season's top members and a one-tap join.
 */
export function PslSeasonLeagueCard({
  placement,
  showTable = true,
  className,
}: {
  placement: string;
  showTable?: boolean;
  className?: string;
}) {
  const { t } = useTranslation("competitions");
  const { t: tl } = useTranslation("leagues");
  const { league, memberOf, setMemberOf, ready, isSignedIn } = usePslSeasonLeague();
  const [rows, setRows] = useState<PublicLeagueRow[] | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!showTable || !league) return;
    let live = true;
    fetchPublicLeagueStandings(PSL_PUBLIC_LEAGUE, undefined, 5)
      .then((r) => live && setRows(r))
      .catch(() => live && setRows([]));
    return () => {
      live = false;
    };
  }, [league, showTable]);

  if (!ready || !league) return null;

  async function join() {
    if (!league) return;
    setBusy(true);
    try {
      const id = await joinLeague(league.invite_code);
      setMemberOf(id);
      trackEvent("league_joined", { via: `psl_season_${placement}` });
      toast.success(t("season.joined"));
    } catch (err) {
      toast.error(tl(`errors.${leagueErrorKey(err instanceof Error ? err.message : "")}`));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      aria-labelledby={`psl-season-${placement}`}
      className={cn("border-2 border-ink bg-card", className)}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-t-lg border-b-4 border-primary bg-ink p-4 text-ink-foreground">
        <div className="min-w-0">
          <p className="text-xs font-bold text-primary">{t("season.kicker")}</p>
          <h2 id={`psl-season-${placement}`} className="mt-1 font-display text-lg font-extrabold">
            {league.name}
          </h2>
        </div>
        {/* This count leaves Puntr's admins out, so 1 is already someone who joined. */}
        {league.members > 0 && (
          <p className="flex items-center gap-1.5 text-xs font-semibold">
            <Users className="size-3.5 text-primary" aria-hidden="true" />
            {t("season.members", { count: league.members })}
          </p>
        )}
      </div>
      <div className="space-y-3 p-4 text-sm">
        <p className="text-muted-foreground">{t("season.body")}</p>
        <p className="text-xs text-muted-foreground">
          {t("season.dates", {
            from: formatDate(league.starts_at),
            to: league.ends_at ? formatDate(league.ends_at) : "",
          })}
        </p>
        {showTable && rows && rows.length > 0 && (
          <ol className="divide-y divide-border border border-border" aria-label={t("season.top")}>
            {rows.map((r) => (
              <li key={r.username} className="flex items-center gap-3 px-3 py-2 text-sm">
                <span className="w-6 font-display font-extrabold tnum">{r.rank}</span>
                <Link
                  to="/u/$username"
                  params={{ username: r.username }}
                  className="min-w-0 flex-1 truncate font-semibold hover:underline"
                >
                  @{r.username}
                </Link>
                <span className="tnum text-xs text-muted-foreground">
                  {t("season.row", { correct: r.correct, settled: r.picks_settled })}
                </span>
                <span className="w-12 text-right font-display font-extrabold tnum">
                  {t("points", { count: r.points })}
                </span>
              </li>
            ))}
          </ol>
        )}
        {showTable && rows && rows.length === 0 && (
          <p className="border border-dashed border-border p-3 text-xs text-muted-foreground">
            {t("season.empty")}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          {memberOf ? (
            <>
              <p className="flex items-center gap-1.5 text-sm font-semibold">
                <Check className="size-4 text-primary" aria-hidden="true" />
                {t("season.in")}
              </p>
              <Button asChild size="sm" variant="outline">
                <Link to="/leagues/$leagueId" params={{ leagueId: memberOf }}>
                  <Trophy className="size-4" aria-hidden="true" />
                  {t("season.view")}
                </Link>
              </Button>
            </>
          ) : isSignedIn ? (
            <Button size="sm" onClick={() => void join()} disabled={busy}>
              {t("season.join")}
            </Button>
          ) : (
            <Button asChild size="sm">
              <Link
                to="/l/$code"
                params={{ code: league.invite_code }}
                onClick={() => trackEvent("psl_season_join_clicked", { placement })}
              >
                {t("season.joinSignedOut")}
              </Link>
            </Button>
          )}
        </div>
        <p className="text-[11px] text-muted-foreground">{t("season.fine")}</p>
        <RgNotice variant="compact" />
      </div>
    </section>
  );
}
