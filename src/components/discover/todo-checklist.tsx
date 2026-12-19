import type { SupabaseClient } from "@supabase/supabase-js";
import { Link } from "@tanstack/react-router";
import {
  BellRing,
  Check,
  ChevronRight,
  Gift,
  ListChecks,
  Mail,
  MessageCircle,
  ShieldCheck,
  Target,
  Trophy,
  UserRoundCheck,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { useSession } from "@/components/session";
import { supabase } from "@/integrations/supabase/client";
import { points } from "@/lib/format";
import { loadQuests, subscribeKickoffRefresh } from "@/lib/quests";
import { notifyPointsChanged } from "@/lib/rewards-data";
import {
  buildTodoRows,
  sortTodoRows,
  TODO_PICKS_TARGET,
  type TodoCode,
  type TodoSignals,
} from "@/lib/todo-checklist";
import { cn } from "@/lib/utils";

const db = supabase as unknown as SupabaseClient;

const ICON: Record<TodoCode, LucideIcon> = {
  confirm_email: Mail,
  complete_profile: UserRoundCheck,
  enable_mfa: ShieldCheck,
  email_updates: BellRing,
  whatsapp_updates: MessageCircle,
  join_league: Trophy,
  three_picks: Target,
  refer_friend: Users,
};

/**
 * The Matchday Hub TO DO checklist, shown once the Kickoff Quests are finished. It re-checks itself whenever the
 * member comes back to the tab, locks a pick, joins a league or follows someone, so ticks appear without a reload.
 */
export function TodoChecklist() {
  const { t } = useTranslation("quests");
  const { user, profile } = useSession();
  const userId = user?.id;
  const [signals, setSignals] = useState<TodoSignals | null>(null);

  const reload = useCallback(async () => {
    if (!userId) return;
    try {
      await db.rpc("kickoff_quests_sync");
      const [{ summary, newlyAwarded }, leagues, picks] = await Promise.all([
        loadQuests(userId),
        db.from("league_members").select("league_id", { count: "exact", head: true }).eq("user_id", userId),
        db.from("predictions").select("id", { count: "exact", head: true }).eq("user_id", userId),
      ]);
      const live = summary.rows.filter((r) => !r.coming_soon && r.rewarded !== false);
      setSignals({
        verified: new Set(summary.rows.filter((r) => r.status === "verified").map((r) => r.code)),
        liveQuests: new Set(live.map((r) => r.code)),
        questPoints: Object.fromEntries(live.map((r) => [r.code, r.points])),
        leagueCount: leagues.error ? null : (leagues.count ?? 0),
        pickCount: picks.error ? null : (picks.count ?? 0),
      });
      if (newlyAwarded > 0) {
        toast.success(t("awarded", { points: points(newlyAwarded) }));
        notifyPointsChanged();
      }
    } catch {
      /* keep what is on screen; the next focus or refresh tries again */
    }
  }, [userId, t]);

  useEffect(() => {
    void reload();
    return subscribeKickoffRefresh(window, document, () => void reload());
  }, [reload]);

  const rows = useMemo(() => (signals ? sortTodoRows(buildTodoRows(signals)) : []), [signals]);
  if (!user || !profile || !signals || rows.length === 0) return null;

  const done = rows.filter((r) => r.done).length;
  const pct = Math.round((done / rows.length) * 100);
  const allDone = done === rows.length;
  const waiting = rows.filter((r) => !r.done && r.points).reduce((n, r) => n + (r.points ?? 0), 0);

  return (
    <section className="mb-7 overflow-hidden rounded-2xl border border-border bg-card" aria-labelledby="todo-title">
      <div className="border-b border-border p-4 sm:p-5">
        <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
          <ListChecks className="size-4" aria-hidden="true" /> {t("todo.eyebrow")}
        </p>
        <h2 id="todo-title" className="mt-1 font-display text-xl font-extrabold tracking-tight">
          {allDone ? t("todo.doneTitle") : t("todo.title")}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {allDone ? t("todo.doneBody") : waiting > 0 ? t("todo.subtitleWaiting", { points: points(waiting) }) : t("todo.subtitle")}
        </p>
        <div className="mt-3 flex items-center gap-3">
          <div
            className="h-2 flex-1 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={t("todo.progressLabel")}
          >
            <div
              className="h-full rounded-full bg-primary transition-all duration-700 motion-reduce:transition-none"
              style={{ width: `${pct}%` }}
            />
          </div>
          <span className="text-xs font-bold tnum">{t("todo.progress", { done, total: rows.length })}</span>
        </div>
      </div>
      <ul className="divide-y divide-border">
        {rows.map((r) => {
          const Icon = ICON[r.code];
          return (
            <li key={r.code}>
              <Link
                to={r.href}
                className={cn(
                  "flex items-center gap-3 p-4 transition-colors hover:bg-muted/50",
                  r.done && "bg-primary-soft/30",
                )}
              >
                <span
                  className={cn(
                    "grid size-10 shrink-0 place-items-center rounded-xl",
                    r.done ? "bg-primary text-primary-foreground" : "bg-muted text-foreground",
                  )}
                >
                  {r.done ? <Check className="size-5" aria-hidden="true" /> : <Icon className="size-5" aria-hidden="true" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cn("flex flex-wrap items-center gap-2 text-sm font-semibold", r.done && "text-muted-foreground line-through")}>
                    {t(`todo.item.${r.code}.title`)}
                    {!r.done && r.points ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-foreground px-2 py-0.5 text-[11px] font-bold text-background tnum">
                        <Gift className="size-3" aria-hidden="true" /> +{points(r.points)}
                      </span>
                    ) : null}
                    {!r.done && r.progress !== null ? (
                      <span className="rounded-full border border-border px-2 py-0.5 text-[11px] font-bold text-muted-foreground tnum">
                        {r.progress}/{TODO_PICKS_TARGET}
                      </span>
                    ) : null}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">{t(`todo.item.${r.code}.description`)}</span>
                </span>
                {!r.done && <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
