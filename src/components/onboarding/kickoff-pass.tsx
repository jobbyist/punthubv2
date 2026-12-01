import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Link } from "@tanstack/react-router";
import { AnimatePresence, motion } from "motion/react";
import { Check, ChevronDown, ChevronUp, Compass, Coins, Download, Trophy } from "lucide-react";
import { toast } from "sonner";

import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { points } from "@/lib/format";
import { notifyPointsChanged } from "@/lib/rewards-data";
import { assignOnboardingVariant, type OnboardingVariant } from "@/lib/ab-testing";
import { trackEvent } from "@/lib/analytics";

export type QuestCode =
  "follow_team" | "select_bookmaker" | "first_prediction" | "duel_vote" | "kickoff_install_pwa";
type Quest = {
  code: QuestCode;
  title: string;
  description: string;
  points: number;
  href: "/teams" | "/account" | "/fixtures" | "/duels" | "/discover";
  action: string;
};
type Progress = { quest_code: QuestCode; status: string; points_awarded: number };

const QUESTS: Quest[] = [
  {
    code: "follow_team",
    title: "Follow your team",
    description: "Get matchday updates for your favourite PSL or international club.",
    points: 100,
    href: "/teams",
    action: "Follow",
  },
  {
    code: "select_bookmaker",
    title: "Set preferred bookmaker",
    description:
      "Tailor odds comparisons to the bookmaker you already use. No account creation required.",
    points: 50,
    href: "/account",
    action: "Choose",
  },
  {
    code: "first_prediction",
    title: "Lock your first pick",
    description: "Submit your first match prediction and start building your record.",
    points: 150,
    href: "/fixtures",
    action: "Predict",
  },
  {
    code: "duel_vote",
    title: "Cast a community duel vote",
    description: "Have your say in today's active Head-to-Head Duel Showdown.",
    points: 50,
    href: "/duels",
    action: "Vote",
  },
  {
    code: "kickoff_install_pwa",
    title: "Add Puntr to your home screen",
    description: "Install Puntr for quicker access to your matchday hub.",
    points: 100,
    href: "/discover",
    action: "Install",
  },
];
const db = supabase as unknown as SupabaseClient;

const BOOKMAKERS = [
  ["betway", "Betway"],
  ["hollywoodbets", "Hollywoodbets"],
  ["supabets", "Supabets"],
  ["sportingbet", "Sportingbet"],
  ["playabets", "Playabets"],
  ["betfair", "Betfair"],
  ["10bet", "10bet"],
  ["worldsportsbetting", "World Sports Betting"],
] as const;

export function KickoffPass({
  onProgressChange,
}: {
  onProgressChange?: (codes: QuestCode[]) => void;
}) {
  const { user, profile } = useSession();
  const userId = user?.id;
  const onboardingExperiment = user?.user_metadata?.["onboarding_experiment"];
  const onboardingVariant = user?.user_metadata?.["onboarding_variant"];
  const [variant, setVariant] = useState<OnboardingVariant>("variant_b");
  const [progress, setProgress] = useState<Progress[]>([]);
  const [bookmaker, setBookmaker] = useState("");
  const [expanded, setExpanded] = useState(true);
  const [busy, setBusy] = useState(false);
  const [celebrating, setCelebrating] = useState(false);
  const [rewardBurst, setRewardBurst] = useState<{ code: QuestCode; points: number } | null>(null);
  const [hiddenToday, setHiddenToday] = useState(false);
  const [dockVisible, setDockVisible] = useState(false);
  const sectionRef = useRef<HTMLElement | null>(null);
  const previousDone = useRef(new Set<QuestCode>());
  const milestoneTriggered = useRef(false);
  const progressLoaded = useRef(false);

  const refresh = useCallback(async () => {
    if (!user) return;
    await db.rpc("kickoff_quests_sync");
    const [{ data }, { data: prefs }] = await Promise.all([
      db.from("quest_progress").select("quest_code,status,points_awarded").eq("user_id", user.id),
      db
        .from("member_preferences")
        .select("preferred_bookmaker")
        .eq("user_id", user.id)
        .maybeSingle(),
    ]);
    const rows = (data ?? []) as Progress[];
    const kickoffRows = rows.filter((row) => QUESTS.some((q) => q.code === row.quest_code));
    if (!progressLoaded.current) {
      previousDone.current = new Set(
        kickoffRows.filter((row) => row.status === "verified").map((row) => row.quest_code),
      );
      progressLoaded.current = true;
    }
    setProgress(kickoffRows);
    setBookmaker(
      (prefs as { preferred_bookmaker?: string | null } | null)?.preferred_bookmaker ?? "",
    );
  }, [user]);

  useEffect(() => {
    let live = true;
    void assignOnboardingVariant(userId, {
      onboarding_experiment: onboardingExperiment,
      onboarding_variant: onboardingVariant,
    }).then((assigned) => {
      if (live) setVariant(assigned);
    });
    return () => {
      live = false;
    };
  }, [userId, onboardingExperiment, onboardingVariant]);

  useEffect(() => {
    progressLoaded.current = false;
    previousDone.current = new Set();
    try {
      setHiddenToday(localStorage.getItem("puntr:kickoff:hidden") === new Date().toDateString());
    } catch {
      /* storage unavailable */
    }
    void refresh();
    const onRefresh = () => void refresh();
    window.addEventListener("puntr:kickoff:refresh", onRefresh);
    const channel = user
      ? supabase
          .channel(`kickoff-progress-${user.id}`)
          .on(
            "postgres_changes",
            {
              event: "*",
              schema: "public",
              table: "quest_progress",
              filter: `user_id=eq.${user.id}`,
            },
            onRefresh,
          )
          .subscribe()
      : null;
    return () => {
      window.removeEventListener("puntr:kickoff:refresh", onRefresh);
      if (channel) void supabase.removeChannel(channel);
    };
  }, [refresh, user]);

  useEffect(() => {
    const element = sectionRef.current;
    if (!element || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setDockVisible(!entry?.isIntersecting), {
      threshold: 0.1,
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [user?.id]);

  const visibleQuests = useMemo(
    () =>
      variant === "variant_a"
        ? QUESTS.filter((q) => q.code !== "select_bookmaker" && q.code !== "duel_vote")
        : QUESTS,
    [variant],
  );
  const completed = useMemo(
    () => new Set(progress.filter((row) => row.status === "verified").map((row) => row.quest_code)),
    [progress],
  );
  const doneCount = visibleQuests.filter((q) => completed.has(q.code)).length;
  const nextCode = visibleQuests.find((q) => !completed.has(q.code))?.code;
  const totalPoints = visibleQuests.reduce((sum, q) => sum + q.points, 0);
  const earned = visibleQuests
    .filter((q) => completed.has(q.code))
    .reduce((sum, q) => sum + q.points, 0);

  useEffect(() => {
    const newlyDone = [...completed].filter((code) => !previousDone.current.has(code));
    if (progressLoaded.current && newlyDone.length > 0) {
      const row = progress.find((item) => item.quest_code === newlyDone[0]);
      const quest = QUESTS.find((item) => item.code === newlyDone[0]);
      if (quest) {
        const pointsAwarded = row?.points_awarded || quest.points;
        trackEvent("kickoff_quest_completed", {
          quest_code: quest.code,
          points_awarded: pointsAwarded,
          time_to_complete_sec: Math.max(
            0,
            Math.floor((Date.now() - new Date(user?.created_at ?? Date.now()).getTime()) / 1000),
          ),
          variant,
        });
        setRewardBurst({ code: quest.code, points: pointsAwarded });
        window.setTimeout(() => setRewardBurst(null), 1200);
        toast.success(`+${points(pointsAwarded)} PuntPoints unlocked`);
        notifyPointsChanged();
        if ("vibrate" in navigator) navigator.vibrate?.(20);
      }
    }
    previousDone.current = completed;
    onProgressChange?.([...completed]);
    if (doneCount >= visibleQuests.length && visibleQuests.length > 0) {
      setCelebrating(true);
      const timer = window.setTimeout(() => setExpanded(false), 5000);
      return () => window.clearTimeout(timer);
    }
    if (doneCount >= 2 && !milestoneTriggered.current) {
      milestoneTriggered.current = true;
      window.dispatchEvent(
        new CustomEvent("puntr:pwa:trigger", { detail: { reason: "milestone_2_quests" } }),
      );
    }
    return undefined;
  }, [
    completed,
    progress,
    doneCount,
    visibleQuests.length,
    onProgressChange,
    user?.created_at,
    variant,
  ]);

  const saveBookmaker = async (value: string) => {
    if (!user || !value) return;
    setBusy(true);
    try {
      const { error } = await db
        .from("member_preferences")
        .upsert({ user_id: user.id, preferred_bookmaker: value }, { onConflict: "user_id" });
      if (error) throw error;
      await refresh();
      toast.success("Odds preference saved.");
    } catch {
      toast.error("Could not save your bookmaker preference.");
    } finally {
      setBusy(false);
    }
  };

  const install = () => {
    window.dispatchEvent(new Event("puntr:request-install"));
  };

  if (!user || !profile) return null;
  if (hiddenToday) return null;

  return (
    <section
      ref={sectionRef}
      className="relative mb-6 overflow-visible rounded-2xl border border-border bg-card text-card-foreground shadow-sm"
      aria-labelledby="kickoff-pass-title"
    >
      {celebrating && expanded && doneCount === visibleQuests.length ? (
        <div className="rounded-2xl border border-primary/30 bg-primary/10 p-5">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-primary">
            <Trophy className="size-4" /> Kickoff Pass completed
          </p>
          <h2 className="mt-2 font-display text-xl font-extrabold">
            You earned {points(earned)} PuntPoints.
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Your feed is personalised and your streak has started. You're ready for matchday.
          </p>
          <Link
            to="/fixtures"
            className="mt-4 inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-bold text-primary-foreground"
          >
            Browse live matches
          </Link>
        </div>
      ) : (
        <>
          <div className="flex items-center gap-3 p-4 sm:p-5">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary shadow-sm">
              <Compass className="size-5 animate-pulse" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-display text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                Matchday Kickoff Quests
              </p>
              <h2 id="kickoff-pass-title" className="mt-1 text-sm font-semibold">
                Complete your kickoff missions to unlock up to {points(totalPoints)} free PuntPoints
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                {doneCount} of {visibleQuests.length} done ·{" "}
                {Math.round((doneCount / visibleQuests.length) * 100)}%
              </p>
            </div>
            <div
              className="grid size-12 shrink-0 place-items-center rounded-full border-2 border-primary/30 text-xs font-bold tabular-nums"
              style={{
                background: `conic-gradient(var(--primary) ${(doneCount / visibleQuests.length) * 100}%, transparent 0)`,
              }}
            >
              <span className="grid size-9 place-items-center rounded-full bg-card">
                {Math.round((doneCount / visibleQuests.length) * 100)}%
              </span>
            </div>
            <Button
              variant="ghost"
              size="icon"
              aria-label={expanded ? "Collapse kickoff pass" : "Expand kickoff pass"}
              onClick={() => setExpanded((v) => !v)}
            >
              {expanded ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
            </Button>
          </div>
          {expanded && (
            <ul className="divide-y divide-border border-t border-border">
              {visibleQuests.map((quest, index) => {
                const done = completed.has(quest.code);
                return (
                  <li
                    key={quest.code}
                    className={`relative flex flex-wrap items-center gap-3 p-3.5 transition-colors sm:p-4 ${done ? "bg-primary/10" : quest.code === nextCode ? "bg-primary/[0.04]" : ""}`}
                  >
                    <span
                      className={`grid size-8 shrink-0 place-items-center rounded-full border text-xs font-mono font-bold ${done ? "border-primary bg-primary text-primary-foreground" : quest.code === nextCode ? "animate-pulse border-primary text-primary" : "border-dashed border-border text-muted-foreground"}`}
                    >
                      {done ? (
                        <motion.span
                          initial={{ scale: 0.8 }}
                          animate={{ scale: [0.8, 1.25, 1] }}
                          transition={{ type: "spring", stiffness: 420, damping: 16 }}
                        >
                          <Check className="size-4" />
                        </motion.span>
                      ) : (
                        String(index + 1).padStart(2, "0")
                      )}
                    </span>
                    <AnimatePresence>
                      {rewardBurst?.code === quest.code && (
                        <motion.span
                          initial={{ opacity: 0, y: 8, scale: 0.85 }}
                          animate={{ opacity: 1, y: -18, scale: 1 }}
                          exit={{ opacity: 0, y: -30 }}
                          transition={{ duration: 1.2 }}
                          className="absolute right-4 top-1 z-10 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-[11px] font-bold text-primary"
                        >
                          +{rewardBurst.points} PuntPoints!
                        </motion.span>
                      )}
                    </AnimatePresence>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`font-display text-sm font-semibold ${done ? "text-muted-foreground line-through" : ""}`}
                      >
                        {quest.title}
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                        {quest.description}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full border border-primary/20 bg-primary/10 px-2 py-1 text-[10px] font-bold text-primary">
                      <Coins className="size-3" /> +{quest.points} PTS
                    </span>
                    {quest.code === "select_bookmaker" ? (
                      <select
                        aria-label="Preferred bookmaker for odds tailoring"
                        value={bookmaker}
                        disabled={busy || done}
                        onChange={(event) => void saveBookmaker(event.target.value)}
                        className="h-9 min-w-32 rounded-lg border border-border bg-background px-2 text-xs"
                      >
                        <option value="">Choose bookmaker</option>
                        {BOOKMAKERS.map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </select>
                    ) : quest.code === "kickoff_install_pwa" ? (
                      <Button size="sm" variant="outline" onClick={install} disabled={done}>
                        <Download className="mr-1 size-3.5" /> Install
                      </Button>
                    ) : (
                      <Button size="sm" variant="outline" asChild disabled={done}>
                        <Link to={quest.href}>{quest.action}</Link>
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-muted-foreground">
            <span>
              {points(earned)} PuntPoints earned · {points(totalPoints - earned)} waiting
            </span>
            <button
              type="button"
              onClick={() => {
                setHiddenToday(true);
                try {
                  localStorage.setItem("puntr:kickoff:hidden", new Date().toDateString());
                } catch {
                  /* local storage is optional */
                }
              }}
              className="font-semibold hover:text-foreground"
            >
              Hide for today
            </button>
          </div>
        </>
      )}
      {(!expanded || dockVisible) && (
        <button
          type="button"
          onClick={() => {
            setExpanded(true);
            sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
          }}
          className="fixed bottom-24 right-4 z-[65] inline-flex items-center gap-3 rounded-full md:hidden border border-border bg-card/95 px-4 py-2.5 text-sm font-semibold text-card-foreground shadow-2xl backdrop-blur-md"
        >
          <span className="grid size-7 place-items-center rounded-full border-2 border-primary/40 text-[10px] font-bold text-primary">
            {doneCount}/{visibleQuests.length}
          </span>
          Kickoff · {points(totalPoints - earned)} PTS waiting
        </button>
      )}
    </section>
  );
}
