import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "@tanstack/react-router";
import { ArrowRight, FileText, Swords, History, Sparkles } from "lucide-react";

import { useSession } from "@/components/session";
import { supabase } from "@/integrations/supabase/client";
import { fetchDuels } from "@/lib/duels-data";
import { fetchFixture } from "@/lib/pick-data";
import { formatDateTime } from "@/lib/format";
import { useUserContext } from "@/components/user-context";
import { getPuntPicksStatus } from "@/lib/puntpicks.functions";
import { trackEvent } from "@/lib/analytics";

type ResumeData = {
  slip: { id: string; bookmaker: string | null; bet_type: string; updated_at: string } | null;
  duel: Awaited<ReturnType<typeof fetchDuels>>[number] | null;
  match: Awaited<ReturnType<typeof fetchFixture>>;
  puntPicksDrafts: number;
};

export function DiscoverContinue() {
  const { t } = useTranslation("predictions");
  const { user } = useSession();
  const ctx = useUserContext();
  const [data, setData] = useState<ResumeData>({
    slip: null,
    duel: null,
    match: null,
    puntPicksDrafts: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    let active = true;
    const lastMatchId = ctx.local.lastMatchId;
    void Promise.allSettled([
      supabase
        .from("bet_slips")
        .select("id,bookmaker,bet_type,updated_at")
        .eq("user_id", user.id)
        .eq("status", "draft")
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      fetchDuels("mine", undefined, 12),
      lastMatchId ? fetchFixture(lastMatchId) : Promise.resolve(null),
      getPuntPicksStatus(),
    ])
      .then(([slipResult, duelResult, matchResult, puntPicksResult]) => {
        if (!active) return;
        const slip =
          slipResult.status === "fulfilled" && !slipResult.value.error
            ? (slipResult.value.data as ResumeData["slip"])
            : null;
        const duels = duelResult.status === "fulfilled" ? duelResult.value : [];
        const duel =
          duels.find((item) => item.status === "active" || item.status === "pending") ?? null;
        const match = matchResult.status === "fulfilled" ? matchResult.value : null;
        const puntPicksDrafts =
          puntPicksResult.status === "fulfilled" && puntPicksResult.value.state === "ready"
            ? puntPicksResult.value.resumableDrafts
            : 0;
        setData({ slip, duel, match, puntPicksDrafts });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user?.id, ctx.local.lastMatchId]);

  if (!user) return null;
  const hasItems = data.slip || data.duel || data.match || data.puntPicksDrafts > 0;
  return (
    <section className="mb-8" aria-labelledby="discover-continue-title">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 id="discover-continue-title" className="text-lg font-bold">
          {t("discover.continue.title")}
        </h2>
      </div>
      {loading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-24 animate-pulse rounded-xl border border-border bg-card/60"
            />
          ))}
        </div>
      ) : hasItems ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.puntPicksDrafts > 0 && (
            <Link
              to="/puntpicks"
              onClick={() =>
                trackEvent("discover_continue_clicked", {
                  feature: "puntpicks",
                  count: data.puntPicksDrafts,
                })
              }
              className="flex min-w-0 items-center gap-3 rounded-xl border border-primary/30 bg-primary/5 p-3 transition-colors hover:border-primary/60"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary">
                <Sparkles className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">
                  {t("discover.continue.puntPicksTitle")}
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  {t("discover.continue.puntPicksBody", { count: data.puntPicksDrafts })}
                </span>
              </span>
              <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
            </Link>
          )}
          {data.slip && (
            <Link
              to="/slips"
              search={{ tab: "mine" }}
              onClick={() => trackEvent("discover_continue_clicked", { feature: "slip" })}
              className="flex min-w-0 items-center gap-3 rounded-xl border border-border bg-card p-3 transition-colors hover:border-primary/50"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary">
                <FileText className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">
                  {t("discover.continue.slipTitle")}
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  {data.slip.bookmaker || t("discover.continue.savedDraft")} ·{" "}
                  {t("discover.continue.updated", {
                    date: formatDateTime(new Date(data.slip.updated_at)),
                  })}
                </span>
              </span>
              <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
            </Link>
          )}
          {data.duel && (
            <Link
              to="/duels/$duelId"
              params={{ duelId: data.duel.id }}
              onClick={() => trackEvent("discover_continue_clicked", { feature: "duel" })}
              className="flex min-w-0 items-center gap-3 rounded-xl border border-border bg-card p-3 transition-colors hover:border-primary/50"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary">
                <Swords className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">
                  {data.duel.status === "active"
                    ? t("discover.continue.activeDuel")
                    : t("discover.continue.pendingDuel")}
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  {data.duel.fixture.home} vs {data.duel.fixture.away}
                </span>
              </span>
              <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
            </Link>
          )}
          {data.match && (
            <Link
              to="/match/$fixtureId"
              params={{ fixtureId: data.match.id }}
              onClick={() => trackEvent("discover_continue_clicked", { feature: "recent_match" })}
              className="flex min-w-0 items-center gap-3 rounded-xl border border-border bg-card p-3 transition-colors hover:border-primary/50"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary">
                <History className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">
                  {t("discover.continue.recentMatch")}
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  {data.match.home} vs {data.match.away}
                </span>
              </span>
              <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
            </Link>
          )}
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-border p-4">
          <p className="text-sm text-muted-foreground">{t("discover.continue.empty")}</p>
          <Link to="/fixtures" className="text-sm font-semibold text-primary hover:underline">
            {t("discover.continue.explore")}
          </Link>
        </div>
      )}
    </section>
  );
}
