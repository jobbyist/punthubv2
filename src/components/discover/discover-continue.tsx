import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, FileText, Swords, History } from "lucide-react";

import { useSession } from "@/components/session";
import { supabase } from "@/integrations/supabase/client";
import { fetchDuels } from "@/lib/duels-data";
import { fetchFixture } from "@/lib/pick-data";
import { formatDateTime } from "@/lib/format";

type ResumeData = {
  slip: { id: string; bookmaker: string | null; bet_type: string; updated_at: string } | null;
  duel: Awaited<ReturnType<typeof fetchDuels>>[number] | null;
  match: Awaited<ReturnType<typeof fetchFixture>>;
};

export function DiscoverContinue() {
  const { user } = useSession();
  const [data, setData] = useState<ResumeData>({ slip: null, duel: null, match: null });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) { setLoading(false); return; }
    let active = true;
    const lastMatchId = (() => {
      try { return localStorage.getItem(`puntr:last-match:${user.id}`); } catch { return null; }
    })();
    void Promise.allSettled([
      supabase.from("bet_slips").select("id,bookmaker,bet_type,updated_at")
        .eq("user_id", user.id).eq("status", "draft").order("updated_at", { ascending: false }).limit(1).maybeSingle(),
      fetchDuels("mine", undefined, 12),
      lastMatchId ? fetchFixture(lastMatchId) : Promise.resolve(null),
    ]).then(([slipResult, duelResult, matchResult]) => {
      if (!active) return;
      const slip = slipResult.status === "fulfilled" && !slipResult.value.error
        ? slipResult.value.data as ResumeData["slip"] : null;
      const duels = duelResult.status === "fulfilled" ? duelResult.value : [];
      const duel = duels.find((item) => item.status === "active" || item.status === "pending") ?? null;
      const match = matchResult.status === "fulfilled" ? matchResult.value : null;
      setData({ slip, duel, match });
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user?.id]);

  if (!user) return null;
  const hasItems = data.slip || data.duel || data.match;
  return (
    <section className="mb-8" aria-labelledby="discover-continue-title">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 id="discover-continue-title" className="text-lg font-bold">{/* translated by shared copy below */}Continue where you left off</h2>
      </div>
      {loading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          {[0, 1, 2].map((i) => <div key={i} className="h-24 animate-pulse rounded-xl border border-border bg-card/60" />)}
        </div>
      ) : hasItems ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.slip && (
            <Link to="/slips" search={{ tab: "mine" }} className="flex min-w-0 items-center gap-3 rounded-xl border border-border bg-card p-3 transition-colors hover:border-primary/50">
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary"><FileText className="size-5" /></span>
              <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">Unfinished slip</span><span className="block truncate text-xs text-muted-foreground">{data.slip.bookmaker || "Your saved draft"} · Updated {formatDateTime(new Date(data.slip.updated_at))}</span></span>
              <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
            </Link>
          )}
          {data.duel && (
            <Link to="/duels/$duelId" params={{ duelId: data.duel.id }} className="flex min-w-0 items-center gap-3 rounded-xl border border-border bg-card p-3 transition-colors hover:border-primary/50">
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary"><Swords className="size-5" /></span>
              <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{data.duel.status === "active" ? "Active duel" : "Pending duel"}</span><span className="block truncate text-xs text-muted-foreground">{data.duel.fixture.home} vs {data.duel.fixture.away}</span></span>
              <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
            </Link>
          )}
          {data.match && (
            <Link to="/match/$fixtureId" params={{ fixtureId: data.match.id }} className="flex min-w-0 items-center gap-3 rounded-xl border border-border bg-card p-3 transition-colors hover:border-primary/50">
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary"><History className="size-5" /></span>
              <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">Recently viewed match</span><span className="block truncate text-xs text-muted-foreground">{data.match.home} vs {data.match.away}</span></span>
              <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
            </Link>
          )}
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-border p-4">
          <p className="text-sm text-muted-foreground">Your drafts, duels and recently viewed matches will appear here.</p>
          <Link to="/fixtures" className="text-sm font-semibold text-primary hover:underline">Explore fixtures</Link>
        </div>
      )}
    </section>
  );
}
