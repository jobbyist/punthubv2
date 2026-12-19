import { bookmakerBySlug } from "@/lib/bookmaker-directory";
import { useCallback, useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useTranslation } from "react-i18next";

import { useSession } from "@/components/session";
import type { useMemberWelcome } from "@/hooks/use-member-welcome";
import { memberGreeting, welcomeBody } from "@/lib/member-greeting";
import { TodoChecklist } from "@/components/discover/todo-checklist";
import { KickoffPass } from "@/components/onboarding/kickoff-pass";
import type { QuestCode } from "@/components/onboarding/kickoff-pass";
import { LiveMatchCard } from "@/components/match/live-match-card";
import type { DrawerFixture } from "@/components/match/analytics-drawer";
import { supabase } from "@/integrations/supabase/client";
import type { FinishedRow, TeamForm } from "@/lib/match/form";
import { KICKOFF_CODES, KICKOFF_REFRESH_EVENT } from "@/lib/quests";

type WelcomeFixture = DrawerFixture;
const db = supabase as unknown as SupabaseClient;
// The first-visit welcome ends once the Kickoff Quests are done.
const WELCOME_CODES: readonly string[] = KICKOFF_CODES;

export function DiscoverFirstTimeWelcome({
  onStateChange,
  welcome,
  now,
  fixtures,
  forms,
  rows,
}: {
  onStateChange?: (state: { firstTime: boolean; activationComplete: boolean }) => void;
  welcome: ReturnType<typeof useMemberWelcome>;
  now: Date | null;
  fixtures: WelcomeFixture[];
  forms: Record<string, TeamForm>;
  rows: FinishedRow[];
}) {
  const { user, profile } = useSession();
  const userId = user?.id;
  const [ready, setReady] = useState(false);
  const [firstTime, setFirstTime] = useState(false);
  const [questsLoaded, setQuestsLoaded] = useState(false);
  const [completed, setCompleted] = useState<QuestCode[]>([]);
  const [followedTeam, setFollowedTeam] = useState<string | null>(null);
  const [preferredBookmaker, setPreferredBookmaker] = useState<string | null>(null);
  const [pickCount, setPickCount] = useState<number | null>(null);
  const { t } = useTranslation("quests");

  useEffect(() => {
    setReady(true);
    setQuestsLoaded(false);
    if (!userId) {
      setFirstTime(false);
      setCompleted([]);
      setPickCount(null);
      return;
    }

    let live = true;
    const countPicks = () =>
      void db
        .from("predictions")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .then(({ count, error }) => {
          if (live) setPickCount(error ? null : (count ?? 0));
        });
    countPicks();
    // A pick locked elsewhere in the app fires the Kickoff refresh event: recount so the line stays true.
    window.addEventListener(KICKOFF_REFRESH_EVENT, countPicks);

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
        setFirstTime(done.length < WELCOME_CODES.length);
        setQuestsLoaded(true);
      })
      .catch(() => {
        setFirstTime(true);
        setQuestsLoaded(true);
      });
    return () => {
      live = false;
      window.removeEventListener(KICKOFF_REFRESH_EVENT, countPicks);
    };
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

  if (!ready || !user || !profile || !welcome.ready || !now) return null;
  // Once the Kickoff Quests are finished, the welcome gives way to the TO DO checklist.
  if (!firstTime) return questsLoaded ? <TodoChecklist /> : null;
  const greeting = memberGreeting(welcome.firstVisit, now);
  const body = welcomeBody(pickCount);

  const nextClubFixture = followedTeam
    ? fixtures.find(
        (fixture) =>
          fixture.home.toLowerCase() === followedTeam.toLowerCase() ||
          fixture.away.toLowerCase() === followedTeam.toLowerCase(),
      )
    : undefined;

  return (
    <section className="mb-7 rounded-2xl border border-border bg-card p-4 sm:p-6">
      <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
        {t(greeting.eyebrow)}
      </p>
      <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
        {t(greeting.title, { name: welcome.name })}
      </h1>
      {body && (
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          {t(body.key, { count: body.count })}
        </p>
      )}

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
