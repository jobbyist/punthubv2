import type { SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { useLiveScore } from "@/lib/live-scores/client";
import { supabase } from "@/integrations/supabase/client";
import { mainPick, standing, useMyPicks } from "@/lib/match/my-picks";
import { cn } from "@/lib/utils";

type Goal = {
  id: string;
  side: "home" | "away";
  home_score: number;
  away_score: number;
  minute: string | null;
};

/**
 * "What happened": the goals of a live match, newest first, and what each one did to the member's pick. Read from the
 * unofficial live scores, so it never shows for a match Puntr followed without them, and it never settles anything.
 */
export function MatchTimeline({
  fixture,
}: {
  fixture: { id: string; home: string; away: string };
}) {
  const { t } = useTranslation("match");
  const [goals, setGoals] = useState<Goal[]>([]);
  const row = useLiveScore(fixture.id);
  const pick = mainPick(useMyPicks()[fixture.id]);
  const score = row ? `${row.home_score}-${row.away_score}` : "";

  useEffect(() => {
    let live = true;
    void (supabase as unknown as SupabaseClient)
      .from("live_score_goals")
      .select("id, side, home_score, away_score, minute")
      .eq("fixture_id", fixture.id)
      .order("created_at", { ascending: false })
      .limit(20)
      .then(({ data, error }) => {
        if (error) console.warn("timeline unavailable", error.message);
        else if (live) setGoals((data ?? []) as Goal[]);
      });
    return () => {
      live = false;
    };
  }, [fixture.id, score]);

  if (!goals.length) return null;
  return (
    <section className="rounded-2xl bg-card p-5" aria-labelledby="timeline-title">
      <h2 id="timeline-title" className="text-xl">
        {t("timeline.title")}
      </h2>
      <ol className="mt-3 space-y-1">
        {goals.map((g) => {
          const before = {
            home: g.home_score - (g.side === "home" ? 1 : 0),
            away: g.away_score - (g.side === "away" ? 1 : 0),
          };
          const was = pick ? standing(pick, before.home, before.away) : null;
          const is = pick ? standing(pick, g.home_score, g.away_score) : null;
          const note = is === null || was === null || is === was ? null : is ? "ahead" : "behind";
          return (
            <li key={g.id} className="grid grid-cols-[3rem_minmax(0,1fr)_auto] gap-3 py-2">
              <span className="font-display text-base font-extrabold text-primary tnum">
                {g.minute ?? ""}
              </span>
              <span className="min-w-0">
                <span className="block text-base font-bold leading-snug">
                  {t("timeline.goal", { team: fixture[g.side] })}
                </span>
                {note && (
                  <span
                    className={cn(
                      "mt-1 inline-block rounded-full px-3 py-1 text-[13px] font-semibold",
                      note === "ahead" ? "bg-mint text-mint-ink" : "bg-muted",
                    )}
                  >
                    {t(`timeline.${note}`)}
                  </span>
                )}
              </span>
              <span className="font-display text-base font-extrabold tnum">
                {g.home_score}-{g.away_score}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="mt-2 text-xs text-muted-foreground">{t("timeline.note")}</p>
    </section>
  );
}
