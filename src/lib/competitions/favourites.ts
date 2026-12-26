/**
 * League favourites: a star on each league card and league page. It reads and writes the same private list as the
 * Account favourites editor and the sign-up favourites step (`member_preferences.competitions`, competition keys,
 * at most MAX_FAVOURITES), so the Matchday card and For You order fixtures by it straight away.
 * Teams are followed, not favourited (`@/lib/teams/follows`).
 */
import { useCallback, useEffect, useRef, useState } from "react";

import { useSession } from "@/components/session";
import { trackEvent } from "@/lib/analytics";
import {
  fetchFavourites,
  forgetFavourites,
  MAX_FAVOURITES,
  saveFavourites,
} from "@/lib/preferences";

/** Window event fired after a league favourite changes, so other mounted lists can refresh. */
export const FAVOURITES_CHANGED_EVENT = "puntr:favourites:changed";

export class FavouriteLimitError extends Error {
  constructor() {
    super("favourite_limit");
  }
}

/** Adds or removes one competition, keeping the member's other favourites (sports, other leagues) as they are. */
export async function setCompetitionFavourite(
  userId: string,
  key: string,
  favourite: boolean,
  source: string,
): Promise<string[]> {
  // The list is saved whole, so start from what is stored now.
  forgetFavourites();
  const current = await fetchFavourites(userId);
  const has = current.competitions.includes(key);
  if (favourite && !has && current.competitions.length >= MAX_FAVOURITES)
    throw new FavouriteLimitError();
  const competitions = favourite
    ? has
      ? current.competitions
      : [...current.competitions, key]
    : current.competitions.filter((c) => c !== key);
  await saveFavourites(userId, { sports: current.sports, competitions });
  // Same shape as the sign-up step's `onboarding_favourite` (kind, what), named like team_followed / team_unfollowed.
  trackEvent(favourite ? "competition_favourited" : "competition_unfavourited", {
    kind: "competition",
    what: key,
    source,
  });
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(FAVOURITES_CHANGED_EVENT));
    if (favourite) window.dispatchEvent(new Event("puntr:kickoff:refresh"));
  }
  return competitions;
}

/** Favourite state for the signed-in member, with optimistic toggling. */
export function useCompetitionFavourites() {
  const { user, isSignedIn } = useSession();
  const [keys, setKeys] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const inFlight = useRef(new Set<string>());

  useEffect(() => {
    if (!user) {
      setKeys([]);
      setLoaded(true);
      return;
    }
    let live = true;
    const load = () =>
      void fetchFavourites(user.id)
        .then((f) => {
          if (live) setKeys(f.competitions);
        })
        .catch((e: unknown) => console.error("league favourites load failed", e))
        .finally(() => {
          if (live) setLoaded(true);
        });
    load();
    window.addEventListener(FAVOURITES_CHANGED_EVENT, load);
    return () => {
      live = false;
      window.removeEventListener(FAVOURITES_CHANGED_EVENT, load);
    };
  }, [user]);

  const isFavourite = useCallback((key: string) => keys.includes(key), [keys]);

  const toggle = useCallback(
    async (key: string, source: string): Promise<boolean> => {
      if (!user) throw new Error("Sign in first");
      if (inFlight.current.has(key)) return keys.includes(key);
      inFlight.current.add(key);
      const next = !keys.includes(key);
      const before = keys;
      setPending(key);
      setKeys((ks) => (next ? [...ks, key] : ks.filter((k) => k !== key)));
      try {
        setKeys(await setCompetitionFavourite(user.id, key, next, source));
        return next;
      } catch (error) {
        setKeys(before);
        throw error;
      } finally {
        inFlight.current.delete(key);
        setPending(null);
      }
    },
    [keys, user],
  );

  return { keys, isFavourite, toggle, pending, loaded, isSignedIn, max: MAX_FAVOURITES };
}

export type CompetitionFavourites = ReturnType<typeof useCompetitionFavourites>;
