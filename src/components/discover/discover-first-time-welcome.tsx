import { useCallback, useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

import { useSession } from "@/components/session";
import { KickoffPass } from "@/components/onboarding/kickoff-pass";
import type { QuestCode } from "@/components/onboarding/kickoff-pass";
import { supabase } from "@/integrations/supabase/client";
import { LiveMatchCard } from "@/components/match/live-match-card";
import type { DrawerFixture } from "@/components/match/analytics-drawer";
import type { FinishedRow, TeamForm } from "@/lib/match/form";

type WelcomeFixture = DrawerFixture;

const db = supabase as unknown as SupabaseClient;
const KICKOFF_CODES = [
  "follow_team",
  "select_bookmaker",
  "first_prediction",
  "duel_vote",
  "kickoff_install_pwa",
];

export function DiscoverFirstTimeWelcome({
  onStateChange,
  fixtures,
}: {
  onStateChange?: (state: { firstTime: boolean; activationComplete: boolean }) => void;
  fixtures: WelcomeFixture[];
}) {
  const { user, profile } = useSession();
  const [ready, setReady] = useState(false);
  const [firstTime, setFirstTime] = useState(false);
  const [completed, setCompleted] = useState<QuestCode[]>([]);
  const [followedTeam, setFollowedTeam] = useState<string | null>(null);
  const [preferredBookmaker, setPreferredBookmaker] = useState<string | null>(null);

  useEffect(() => {
    setReady(true);
    if (!user) {
      setFirstTime(false);
      setCompleted([]);
      return;
    }

    const created = user.created_at ? new Date(user.created_at).getTime() : 0;
    const recent = Date.now() - created < 48 * 60 * 60 * 1000;

    void Promise.all([
      db
        .from("quest_progress")
        .select("quest_code,status")
        .eq("user_id", user.id)
        .in("quest_code", KICKOFF_CODES)
        .eq("status", "verified"),
      db
        .from("team_follows")
        .select("team_name")
        .eq("user_id", user.id)
        .order("created_at", { ascending: true })
        .limit(1),
      db
        .from("member_preferences")
        .select("preferred_bookmaker")
        .eq("user_id", user.id)
        .maybeSingle(),
    ])
      .then(([quests, follows, prefs]) => {
        const done = (quests.data ?? []).map((row) => row.quest_code as QuestCode);
        setCompleted(done);
        setFollowedTeam(
          (follows.data?.[0] as { team_name?: string } | undefined)?.team_name ?? null,
        );
        setPreferredBookmaker(
          (prefs.data as { preferred_bookmaker?: string | null } | null)?.preferred_bookmaker ??
            null,
        );
        setFirstTime(recent || done.length < 3);
      })
      .catch(() => setFirstTime(recent));
  }, [user?.id, user?.created_at]);

  const activationComplete =
    completed.includes("follow_team") && completed.includes("first_prediction");
  const handleProgressChange = useCallback(
    (codes: QuestCode[]) => {
      setCompleted(codes);
      const created = user?.created_at ? new Date(user.created_at).getTime() : 0;
      const recent = !!user && Date.now() - created < 48 * 60 * 60 * 1000;
      setFirstTime(recent || codes.length < 3);
    },
    [user?.created_at],
  );

  useEffect(() => {
    onStateChange?.({ firstTime, activationComplete });
  }, [firstTime, activationComplete, onStateChange]);

  if (!ready || !user || !profile || !firstTime) return null;

  const nextClubFixture = followedTeam
    ? fixtures.find(
        (fixture) =>
          fixture.home.toLowerCase() === followedTeam.toLowerCase() ||
          fixture.away.toLowerCase() === followedTeam.toLowerCase(),
      )
    : undefined;

  return (
    <section className="mb-7 rounded-2xl border border-border bg-card p-5 sm:p-6">
      <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
        Your matchday starts here
      </p>
      <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
        Welcome to Puntr, {profile.display_name || "Punter"} 🇿🇦.
      </h1>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
        Your sports intelligence hub is ready. Follow your club and lock your first prediction to
        start climbing the leaderboard.
      </p>

      {nextClubFixture && (
        <div className="mt-5 rounded-xl border border-border bg-muted/40 p-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-primary">
            Your club&apos;s next clash
          </p>
          <p className="mt-1 font-display text-base font-bold">
            {nextClubFixture.home} vs {nextClubFixture.away}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {nextClubFixture.competition} · {formatDateTime(nextClubFixture.kickoff_at)}
          </p>
        </div>
      )}

      {preferredBookmaker && (
        <p className="mt-3 inline-flex rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
          Your bookmaker preference: {preferredBookmaker}
        </p>
      )}

      <div className="mt-5">
        <KickoffPass onProgressChange={handleProgressChange} />
      </div>
    </section>
  );
}
