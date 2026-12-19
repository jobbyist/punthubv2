import { useEffect, useState, type ComponentType } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Coins, Target, Trophy } from "lucide-react";
import { useTranslation } from "react-i18next";

import { ScoresDueNote } from "@/components/leagues/match-score-box";
import { useSession } from "@/components/session";
import { supabase } from "@/integrations/supabase/client";
import { trackEvent } from "@/lib/analytics";
import { POINTS_CHANGED, fetchBalance } from "@/lib/rewards-data";

/** A figure that failed to load is null and shown as "—", never as a misleading 0. */
type Snapshot = { points: number | null; openPicks: number | null; leagues: number | null };

async function loadSnapshot(userId: string): Promise<Snapshot> {
  const [points, open, leagues] = await Promise.allSettled([
    fetchBalance(),
    // Picks whose fixture has not finished yet: they are still waiting for a verified result.
    supabase
      .from("predictions")
      .select("id, fixtures!inner(status)", { count: "exact", head: true })
      .eq("user_id", userId)
      .in("fixtures.status", ["scheduled", "live"]),
    supabase
      .from("league_members")
      .select("league_id", { count: "exact", head: true })
      .eq("user_id", userId)
      .is("left_at", null),
  ]);
  const count = (r: PromiseSettledResult<{ count: number | null; error: unknown }>) =>
    r.status === "fulfilled" && !r.value.error ? r.value.count : null;
  return {
    points: points.status === "fulfilled" ? points.value : null,
    openPicks: count(open),
    leagues: count(leagues),
  };
}

/**
 * Signed-in members' own numbers at the top of the homepage: PuntPoints balance, picks awaiting a result and
 * Mini-Leagues. Reads only the member's own rows; renders nothing for guests.
 */
export function MemberSnapshot({ className }: { className?: string }) {
  const { t } = useTranslation("home");
  const { user, profile } = useSession();
  const [data, setData] = useState<Snapshot | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const bump = () => setVersion((v) => v + 1);
    window.addEventListener(POINTS_CHANGED, bump);
    window.addEventListener("puntr:pick-posted", bump);
    return () => {
      window.removeEventListener(POINTS_CHANGED, bump);
      window.removeEventListener("puntr:pick-posted", bump);
    };
  }, []);

  const userId = user?.id;
  useEffect(() => {
    if (!userId) {
      setData(null);
      return;
    }
    let active = true;
    void loadSnapshot(userId)
      .then((s) => {
        if (active) setData(s);
      })
      .catch(() => {
        // Never leave the skeleton spinning: show "—" for every figure.
        if (active) setData({ points: null, openPicks: null, leagues: null });
      });
    return () => {
      active = false;
    };
  }, [userId, version]);

  if (!user) return null;

  const picksTo = profile?.username ? `/u/${profile.username}` : "/discover";
  const tiles: {
    key: string;
    Icon: ComponentType<{ className?: string }>;
    label: string;
    value: number | null;
    to: string;
    hint: string;
  }[] = [
    {
      key: "points",
      Icon: Coins,
      label: t("snapshot.points"),
      value: data?.points ?? null,
      to: "/puntpoints",
      hint: t("snapshot.pointsHint"),
    },
    {
      key: "open_picks",
      Icon: Target,
      label: t("snapshot.openPicks"),
      value: data?.openPicks ?? null,
      to: picksTo,
      hint: t("snapshot.openPicksHint"),
    },
    {
      key: "leagues",
      Icon: Trophy,
      label: t("snapshot.leagues"),
      value: data?.leagues ?? null,
      to: "/leagues",
      hint: data?.leagues === 0 ? t("snapshot.leaguesEmpty") : t("snapshot.leaguesHint"),
    },
  ];

  return (
    <section aria-labelledby="home-snapshot-title" className={className}>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-x-3 gap-y-1">
        <h2 id="home-snapshot-title" className="min-w-0 text-lg font-bold sm:text-xl">
          {t("snapshot.title")}
        </h2>
        <Link
          to="/discover"
          onClick={() => trackEvent("home_snapshot_clicked", { destination: "discover" })}
          className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          {t("snapshot.hub")} <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      </div>
      <ul className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-3">
        {tiles.map(({ key, Icon, label, value, to, hint }) => (
          <li key={key} className="min-w-0">
            <Link
              to={to as never}
              onClick={() => trackEvent("home_snapshot_clicked", { destination: key })}
              className="flex h-full items-center gap-3 rounded-xl border border-border bg-card p-3.5 transition-colors hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary min-[420px]:flex-col min-[420px]:items-start sm:flex-row sm:items-center"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              {/* w-full: in the stacked three-column layout (420 to 639 px) the text column must take the
                  card's width, or the hint's text sets its width and spills past the card's edge. */}
              <span className="w-full min-w-0">
                <span className="block text-xs font-medium text-muted-foreground wrap-anywhere">
                  {label}
                </span>
                {data === null ? (
                  <span
                    className="mt-1 block h-6 w-12 animate-pulse rounded bg-muted"
                    aria-hidden
                  />
                ) : (
                  <span className="block font-display text-xl font-extrabold tnum min-[420px]:max-sm:text-lg">
                    {value === null ? (
                      <span title={t("snapshot.unavailable")}>
                        —<span className="sr-only">{t("snapshot.unavailable")}</span>
                      </span>
                    ) : (
                      value.toLocaleString("en-ZA")
                    )}
                  </span>
                )}
                <span className="block text-[11px] leading-snug text-muted-foreground wrap-anywhere">
                  {hint}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <ScoresDueNote className="mt-3" />
    </section>
  );
}
