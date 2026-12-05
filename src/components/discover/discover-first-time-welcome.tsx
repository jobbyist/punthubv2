import { bookmakerBySlug } from "@/lib/bookmaker-directory";
import { useCallback, useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useTranslation } from "react-i18next";

import { useSession } from "@/components/session";
import { KickoffPass } from "@/components/onboarding/kickoff-pass";
import type { QuestCode } from "@/components/onboarding/kickoff-pass";
import { LiveMatchCard } from "@/components/match/live-match-card";
import type { DrawerFixture } from "@/components/match/analytics-drawer";
import { supabase } from "@/integrations/supabase/client";
import type { FinishedRow, TeamForm } from "@/lib/match/form";
import { KICKOFF_CODES } from "@/lib/quests";

type WelcomeFixture = DrawerFixture;
const db = supabase as unknown as SupabaseClient;
// The first-visit welcome ends once the Kickoff Quests are done.
const WELCOME_CODES: readonly string[] = KICKOFF_CODES;

export function DiscoverFirstTimeWelcome({
  onStateChange,
  fixtures,
  forms,
  rows,
}: {
  onStateChange?: (state: { firstTime: boolean; activationComplete: boolean }) => void;
  fixtures: WelcomeFixture[];
  forms: Record<string, TeamForm>;
  rows: FinishedRow[];
}) {
  const { user, profile } = useSession();
  const userId = user?.id;
  const [ready, setReady] = useState(false);
  const [firstTime, setFirstTime] = useState(false);
  const [completed, setCompleted] = useState<QuestCode[]>([]);
  const [followedTeam, setFollowedTeam] = useState<string | null>(null);
  const [preferredBookmaker, setPreferredBookmaker] = useState<string | null>(null);
  const [firstName, setFirstName] = useState<string | null>(null);
  const { t } = useTranslation("quests");

  useEffect(() => {
    setReady(true);
    if (!userId) {
      setFirstTime(false);
      setCompleted([]);
      return;
    }

    void Promise.all([
      db
        .from("quest_progress")
        .select("quest_code,status")
        .eq("user_id", userId)
        .in("quest_code", WELCOME_CODES)
        .eq("status", "verified"),
      db
        .from("team_follows")
        .select("team_name")
        .eq("user_id", userId)
        .order("created_at", { ascending: true })
        .limit(1),
      db
        .from("member_preferences")
        .select("preferred_bookmaker")
        .eq("user_id", userId)
        .maybeSingle(),
      db.from("member_details").select("first_name").eq("user_id", userId).maybeSingle(),
    ])
      .then(([quests, follows, prefs, details]) => {
        setFirstName(
          (details.data as { first_name?: string | null } | null)?.first_name?.trim() || null,
        );
        const done = (quests.data ?? []).map((row) => row.quest_code as QuestCode);
        setCompleted(done);
        setFollowedTeam(
          (follows.data?.[0] as { team_name?: string } | undefined)?.team_name ?? null,
        );
        setPreferredBookmaker(
          (prefs.data as { preferred_bookmaker?: string | null } | null)?.preferred_bookmaker ??
            null,
        );
        setFirstTime(done.length < WELCOME_CODES.length);
      })
      .catch(() => setFirstTime(true));
  }, [userId]);

  const activationComplete =
    completed.includes("follow_team") && completed.includes("first_prediction");
  const handleProgressChange = useCallback((codes: QuestCode[]) => {
    setCompleted(codes);
    setFirstTime(
      codes.filter((code) => WELCOME_CODES.includes(code)).length < WELCOME_CODES.length,
    );
  }, []);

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
        {t("welcome.eyebrow")}
      </p>
      <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
        {t("welcome.title", { name: firstName || profile.username })}
      </h1>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
        {t("welcome.body")}
      </p>

      {nextClubFixture && (
        <div className="mt-5 space-y-3">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-primary">
            {t("welcome.nextClash")}
          </p>
          <LiveMatchCard fixture={nextClubFixture} forms={forms} rows={rows} />
        </div>
      )}

      {preferredBookmaker && (
        <p className="mt-3 inline-flex rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
          {t("welcome.bookmaker", {
            name: bookmakerBySlug(preferredBookmaker)?.name ?? preferredBookmaker,
          })}
        </p>
      )}

      <div className="mt-5">
        <KickoffPass onProgressChange={handleProgressChange} />
      </div>
    </section>
  );
}
