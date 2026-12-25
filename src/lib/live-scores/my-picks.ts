import { useMemo } from "react";

import { useMyPicks } from "@/lib/match/my-picks";

/**
 * Fixture ids the signed-in member has an ungraded pick on. Read-only, used only to group the Live Scores page;
 * nothing about the picks is shown or sent anywhere.
 */
export function useMyOpenPickFixtureIds(userId: string | undefined): ReadonlySet<string> {
  const mine = useMyPicks();
  return useMemo(
    () =>
      new Set(
        userId
          ? Object.entries(mine)
              .filter(([, picks]) => picks.some((p) => p.result === null))
              .map(([id]) => id)
          : [],
      ),
    [mine, userId],
  );
}
