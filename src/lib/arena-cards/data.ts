import { useEffect, useState } from "react";

import { useSession } from "@/components/session";
import { arenaRpc } from "@/lib/fantasy-access";
import type { ArenaPosition, ArenaSport } from "@/lib/fantasy-rules";

import { getCardArt } from "./cards.functions";

export interface ArenaCard {
  slug: string;
  tier: "rare";
  price: number;
  /** 0.05 is 5% more points for the holder. */
  boost: number;
  edition: number;
  name: string;
  sport: ArenaSport;
  position: ArenaPosition;
  club: string;
  /** The holder's number, or null while it is not held. */
  number: number | null;
  since: string | null;
}
export interface MyCards {
  /** Arena Points in all. */
  points: number;
  username: string;
  /** What can go on each open sport's cards: points scored in a sport unlock that sport's cards. */
  spend: Partial<Record<ArenaSport, number>>;
  cards: (ArenaCard & { left: number })[];
}
export interface MemberCards {
  points: number;
  cards: ArenaCard[];
}

/** Whether this member can see cards. It only decides what to draw: the database checks every call again. */
export function useCardsOpen(): boolean {
  const { profile } = useSession();
  const userId = profile?.id;
  const [state, setState] = useState<{ userId: string; open: boolean } | null>(null);
  useEffect(() => {
    if (!userId) return;
    let live = true;
    arenaRpc<boolean>("fantasy_cards_open")
      .then((open) => live && setState({ userId, open: open === true }))
      .catch(() => live && setState({ userId, open: false }));
    return () => {
      live = false;
    };
  }, [userId]);
  return state?.userId === userId && state?.open === true;
}

/** still: the small picture. card: the parts for real 3D. flat: front and back, for a browser without WebGL. */
type Size = "still" | "card" | "flat";
const files = new Map<string, Promise<Uint8Array>>();
let waiting: { size: Size; slugs: Set<string>; links: Promise<Record<string, string>> } | null =
  null;

/** One request for links covers every card asked for in the same moment. */
function link(slug: string, size: Size): Promise<string | undefined> {
  if (waiting?.size !== size) {
    const batch = { size, slugs: new Set<string>() };
    waiting = {
      ...batch,
      links: Promise.resolve().then(() => {
        if (waiting?.slugs === batch.slugs) waiting = null;
        return getCardArt({ data: { cards: [...batch.slugs], size } });
      }),
    };
  }
  waiting.slugs.add(slug);
  return waiting.links.then((all) => all[slug]);
}

/** A card's scrambled file. Kept for as long as the page is open, and asked for again after a failure. */
export function cardFile(slug: string, size: Size): Promise<Uint8Array> {
  const key = `${size}:${slug}`;
  const known = files.get(key);
  if (known) return known;
  const file = link(slug, size).then(async (url) => {
    if (!url) throw new Error(`No picture for card ${slug}.`);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Card picture failed: ${res.status}`);
    return new Uint8Array(await res.arrayBuffer());
  });
  files.set(key, file);
  file.catch(() => files.delete(key));
  return file;
}
