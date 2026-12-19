/**
 * Stored league logos (league_logos: official logos mirrored to our storage) for the browser. Loaded once per page
 * load and shared. CompetitionBadge shows the stored logo first, then the bundled /leagues/<key>.webp, then the
 * monogram. Fails soft: until the table exists or a logo is stored, the bundled logo stays.
 */
import { useEffect, useState } from "react";

import { supabase } from "@/integrations/supabase/client";

export type LeagueLogoMap = Map<string, string>;

let cache: LeagueLogoMap | null = null;
let inflight: Promise<LeagueLogoMap> | null = null;
const listeners = new Set<(m: LeagueLogoMap) => void>();

export function loadLeagueLogos(): Promise<LeagueLogoMap> {
  if (cache) return Promise.resolve(cache);
  if (inflight) return inflight;
  inflight = (async () => {
    const map: LeagueLogoMap = new Map();
    const { data, error } = await supabase.from("league_logos").select("competition_key, logo_url");
    if (!error)
      for (const r of (data ?? []) as { competition_key: string; logo_url: string }[])
        if (r.logo_url?.startsWith("https://")) map.set(r.competition_key, r.logo_url);
    if (typeof window !== "undefined") cache = map;
    inflight = null;
    for (const l of listeners) l(map);
    return map;
  })();
  return inflight;
}

export function useLeagueLogos(): LeagueLogoMap | null {
  const [map, setMap] = useState<LeagueLogoMap | null>(cache);
  useEffect(() => {
    if (cache) {
      setMap(cache);
      return;
    }
    listeners.add(setMap);
    void loadLeagueLogos();
    return () => {
      listeners.delete(setMap);
    };
  }, []);
  return map;
}

/** The logo to show for a competition key: the stored official logo, else the bundled one, else null. */
export function leagueLogoFor(
  map: LeagueLogoMap | null,
  key: string | null,
  bundled: string | null,
): string | null {
  return (key && map?.get(key)) || bundled;
}
