/** What a member has tapped on one match, and what may go together. Pure, so the rules are tested. */
import type { Market } from "@/lib/picks";

export type Ticket = Partial<Record<Market, string>>;

/** The order parts are shown and stacked in. */
export const TICKET_ORDER: readonly Market[] = ["1X2", "DC", "BTTS", "OU25"];
/** Markets Stacked Picks can price together. Double chance overlaps with the match result, so it stays a single. */
export const STACKABLE: readonly Market[] = ["1X2", "BTTS", "OU25"];

export interface TicketLeg {
  market: Market;
  selection: string;
}

/** One outcome per market. Tapping it again removes it. */
export function toggleLeg(ticket: Ticket, market: Market, selection: string): Ticket {
  const next = { ...ticket };
  if (next[market] === selection) delete next[market];
  else next[market] = selection;
  return next;
}

export const legsOf = (ticket: Ticket): TicketLeg[] =>
  TICKET_ORDER.flatMap((market) => {
    const selection = ticket[market];
    return selection ? [{ market, selection }] : [];
  });

export const canStack = (legs: readonly TicketLeg[]): boolean =>
  legs.length >= 2 && legs.length <= 3 && legs.every((l) => STACKABLE.includes(l.market));
