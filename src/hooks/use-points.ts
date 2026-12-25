import { useCallback, useEffect, useState } from "react";

import { useSession } from "@/components/session";
import type { WeekProgress } from "@/lib/puntpoints-week";
import {
  fetchBalance,
  fetchRewardsStatus,
  fetchWeekProgress,
  POINTS_CHANGED,
} from "@/lib/rewards-data";

/** Whether PuntPoints are switched on, and the signed-in member's balance. */
export function usePoints() {
  const { profile } = useSession();
  const [enabled, setEnabled] = useState(false);
  const [rewardsEnabled, setRewardsEnabled] = useState(false);
  const [balance, setBalance] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      const s = await fetchRewardsStatus();
      setEnabled(s.points);
      setRewardsEnabled(s.rewards);
      if (s.points && profile) setBalance(await fetchBalance());
      else setBalance(null);
    } catch {
      setBalance(null);
    }
  }, [profile]);

  useEffect(() => {
    void load();
    window.addEventListener(POINTS_CHANGED, load);
    return () => window.removeEventListener(POINTS_CHANGED, load);
  }, [load]);

  return { enabled, rewardsEnabled, balance };
}

/** This week's lock points, scoring picks and current streak for the signed-in member, or null while loading or off. */
export function useWeekProgress(enabled: boolean) {
  const { profile } = useSession();
  const userId = profile?.id ?? null;
  const [progress, setProgress] = useState<WeekProgress | null>(null);

  const load = useCallback(async () => {
    if (!enabled || !userId) {
      setProgress(null);
      return;
    }
    try {
      setProgress(await fetchWeekProgress(userId));
    } catch {
      setProgress(null);
    }
  }, [enabled, userId]);

  useEffect(() => {
    void load();
    window.addEventListener(POINTS_CHANGED, load);
    return () => window.removeEventListener(POINTS_CHANGED, load);
  }, [load]);

  return progress;
}
