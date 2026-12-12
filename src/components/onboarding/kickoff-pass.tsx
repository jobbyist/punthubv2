import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Link } from "@tanstack/react-router";
import { AnimatePresence, motion } from "motion/react";
import { Check, ChevronDown, ChevronUp, Compass, Coins, Download, Trophy } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { points } from "@/lib/format";
import { notifyPointsChanged } from "@/lib/rewards-data";
import { assignOnboardingVariant, type OnboardingVariant } from "@/lib/ab-testing";
import { trackEvent } from "@/lib/analytics";
import { KICKOFF_QUESTS, subscribeKickoffRefresh, type KickoffQuestCode } from "@/lib/quests";

export type QuestCode = KickoffQuestCode;
const QUESTS = KICKOFF_QUESTS;
type Progress = { quest_code: QuestCode; status: string; points_awarded: number };
const db = supabase as unknown as SupabaseClient;

export function KickoffPass({
  onProgressChange,
}: {
  onProgressChange?: (codes: QuestCode[]) => void;
}) {
  const { t } = useTranslation("quests");
  const { user, profile } = useSession();
  const userId = user?.id;
  const onboardingExperiment = user?.user_metadata?.["onboarding_experiment"];
  const onboardingVariant = user?.user_metadata?.["onboarding_variant"];
  const [variant, setVariant] = useState<OnboardingVariant>("variant_b");
  const [progress, setProgress] = useState<Progress[]>([]);
  const [expanded, setExpanded] = useState(true);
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
    const { data } = await db
      .from("quest_progress")
      .select("quest_code,status,points_awarded")
      .eq("user_id", user.id);
    const rows = (data ?? []) as Progress[];
    const kickoffRows = rows.filter((row) => QUESTS.some((q) => q.code === row.quest_code));
    if (!progressLoaded.current) {
      previousDone.current = new Set(
        kickoffRows.filter((row) => row.status === "verified").map((row) => row.quest_code),
      );
      progressLoaded.current = true;
    }
    setProgress(kickoffRows);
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
      setHiddenToday(localStorage.getItem("puntr:kickoff:hidden:v2") === new Date().toDateString());
    } catch {
      /* storage unavailable */
    }
    void refresh();
    const onRefresh = () => void refresh();
    const unsubscribe = subscribeKickoffRefresh(window, document, onRefresh);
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
      unsubscribe();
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
    () => (variant === "variant_a" ? QUESTS.filter((q) => q.code !== "duel_vote") : QUESTS),
    [variant],
  );
  const completed = useMemo(
    () => new Set(progress.filter((row) => row.status === "verified").map((row) => row.quest_code)),
    [progress],
  );
  const doneCount = visibleQuests.filter((q) => completed.has(q.code)).length;
  const completionPercent =
    visibleQuests.length > 0 ? Math.round((doneCount / visibleQuests.length) * 100) : 0;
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
        toast.success(t("kickoff.unlocked", { points: points(pointsAwarded) }));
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
    t,
  ]);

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
            <Trophy className="size-4" /> {t("kickoff.completedEyebrow")}
          </p>
          <h2 className="mt-2 font-display text-xl font-extrabold">
            {t("kickoff.completedTitle", { earned: points(earned) })}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">{t("kickoff.completedBody")}</p>
          <Link
            to="/fixtures"
            className="mt-4 inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-bold text-primary-foreground"
          >
            {t("kickoff.browse")}
          </Link>
        </div>
      ) : (
        <>
          <div className="flex items-start gap-3 p-4 sm:items-center sm:p-5">
            <span className="hidden size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary shadow-sm sm:grid">
              <Compass className="size-5 animate-pulse" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-display text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                {t("title")}
              </p>
              <h2 id="kickoff-pass-title" className="mt-1 text-sm font-semibold">
                {t("kickoff.intro", { total: points(totalPoints) })}
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                {t("kickoff.summary", {
                  done: doneCount,
                  count: visibleQuests.length,
                  percent: completionPercent,
                })}
              </p>
            </div>
            <div
              className="hidden size-12 shrink-0 place-items-center rounded-full border-2 border-primary/30 text-xs font-bold tabular-nums sm:grid"
              style={{
                background: `conic-gradient(var(--primary) ${completionPercent}%, transparent 0)`,
              }}
            >
              <span className="grid size-9 place-items-center rounded-full bg-card">
                {completionPercent}%
              </span>
            </div>
            <Button
              variant="ghost"
              size="icon"
              aria-label={t(expanded ? "kickoff.collapse" : "kickoff.expand")}
              onClick={() => setExpanded((v) => !v)}
            >
              {expanded ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
            </Button>
          </div>
          <div
            aria-hidden
            className="mx-4 mb-4 h-1.5 overflow-hidden rounded-full bg-muted sm:hidden"
          >
            <motion.div
              className="h-full rounded-full bg-primary"
              animate={{ width: `${completionPercent}%` }}
              transition={{ type: "spring", stiffness: 160, damping: 22 }}
            />
          </div>
          {expanded && (
            <ul className="grid gap-px border-t border-border bg-border sm:grid-cols-2">
              {visibleQuests.map((quest, index) => {
                const done = completed.has(quest.code);
                return (
                  <li key={quest.code} className="relative bg-card sm:last:odd:col-span-2">
                    <div
                      className={`flex h-full items-start gap-3 p-4 transition-colors ${done ? "bg-primary/10" : quest.code === nextCode ? "bg-primary/[0.04]" : ""}`}
                    >
                      <span
                        className={`grid size-8 shrink-0 place-items-center rounded-full border text-xs font-mono font-bold ${done ? "border-primary bg-primary text-primary-foreground" : quest.code === nextCode ? "animate-pulse border-primary text-primary" : "border-dashed border-border text-muted-foreground"}`}
                      >
                        {done ? (
                          <motion.span
                            initial={{ scale: 0.8 }}
                            animate={{ scale: [0.8, 1.25, 1] }}
                            transition={{ duration: 0.35, ease: "easeOut" }}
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
                            {t("kickoff.burst", { points: rewardBurst.points })}
                          </motion.span>
                        )}
                      </AnimatePresence>
                      <div className="flex min-w-0 flex-1 flex-col">
                        <p
                          className={`font-display text-sm font-bold leading-snug ${done ? "text-muted-foreground line-through" : ""}`}
                        >
                          {t(`kickoff.quest.${quest.code}.title`)}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                          {t(`kickoff.quest.${quest.code}.description`)}
                        </p>
                        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
                          <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-primary/20 bg-primary/10 px-2 py-1 text-[11px] font-bold text-primary">
                            <Coins className="size-3" />
                            {t("kickoff.pointsBadge", { points: quest.points })}
                          </span>
                          {done ? (
                            <span className="inline-flex min-h-10 items-center gap-1 text-xs font-bold text-primary">
                              <Check className="size-4" aria-hidden /> {t("kickoff.done")}
                            </span>
                          ) : quest.code === "install_pwa" ? (
                            <Button
                              size="sm"
                              variant={quest.code === nextCode ? "default" : "outline"}
                              className="min-h-10 min-w-24"
                              onClick={install}
                            >
                              <Download className="mr-1 size-3.5" /> {t("kickoff.install")}
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              variant={quest.code === nextCode ? "default" : "outline"}
                              className="min-h-10 min-w-24"
                              asChild
                            >
                              <Link
                                to={quest.href}
                                {...("search" in quest ? { search: quest.search } : {})}
                              >
                                {t(`kickoff.quest.${quest.code}.action`)}
                              </Link>
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-muted-foreground">
            <span>
              {t("kickoff.footer", {
                earned: points(earned),
                waiting: points(totalPoints - earned),
              })}
            </span>
            <button
              type="button"
              onClick={() => {
                setHiddenToday(true);
                try {
                  localStorage.setItem("puntr:kickoff:hidden:v2", new Date().toDateString());
                } catch {
                  /* local storage is optional */
                }
              }}
              className="font-semibold hover:text-foreground"
            >
              {t("kickoff.hide")}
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
          {t("kickoff.dock", { waiting: points(totalPoints - earned) })}
        </button>
      )}
    </section>
  );
}
