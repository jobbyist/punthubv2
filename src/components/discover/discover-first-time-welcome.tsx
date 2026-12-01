import { useCallback, useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { formatDateTime } from "@/lib/format";
import { useSession } from "@/components/session";
import { KickoffPass } from "@/components/onboarding/kickoff-pass";
import type { QuestCode } from "@/components/onboarding/kickoff-pass";

type WelcomeFixture = { id: string; home: string; away: string; competition: string; kickoff_at: string };\nconst db = supabase as unknown as SupabaseClient;\n\nexport function DiscoverFirstTimeWelcome({
  onStateChange,
}: {
  onStateChange?: (state: { firstTime: boolean; activationComplete: boolean }) => void;
}) {
  const { user, profile } = useSession();
  const [ready, setReady] = useState(false);
  const [firstTime, setFirstTime] = useState(false);
  const [completed, setCompleted] = useState<QuestCode[]>([]);\n  const [followedTeam, setFollowedTeam] = useState<string | null>(null);\n  const [preferredBookmaker, setPreferredBookmaker] = useState<string | null>(null);

  useEffect(() => {
    setReady(true);
    const created = user?.created_at ? new Date(user.created_at).getTime() : 0;
    setFirstTime(!!user && Date.now() - created < 48 * 60 * 60 * 1000);
  }, [user?.id, user?.created_at]);

  const activationComplete = completed.includes("follow_team") && completed.includes("first_prediction");
  const handleProgressChange = useCallback((codes: QuestCode[]) => {
    setCompleted(codes);
    const created = user?.created_at ? new Date(user.created_at).getTime() : 0;
    const recent = !!user && Date.now() - created < 48 * 60 * 60 * 1000;
    setFirstTime(recent || codes.length < 3);
  }, [user?.created_at]);
  useEffect(() => {
    onStateChange?.({ firstTime, activationComplete });
  }, [firstTime, activationComplete, onStateChange]);

  if (!ready || !user || !profile || !firstTime) return null;

  return (
    <section className="mb-7 rounded-2xl border border-border bg-card p-5 sm:p-6">
      <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary">Your matchday starts here</p>
      <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
        Welcome to Puntr, {profile.display_name || "Punter"}.
      </h1>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
        Your sports intelligence hub is ready. Follow your club and lock your first prediction to start climbing the leaderboard.
      </p>
      <div className="mt-5">
        <KickoffPass onProgressChange={handleProgressChange} />
      </div>
    </section>
  );
}
