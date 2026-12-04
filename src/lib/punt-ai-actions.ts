/** Which actions sit under a PUNT AI answer. Fixed rules on Puntr data; the AI never chooses or writes them. */
import { PRO_MONTHLY_PRICE, PACKS } from "@/lib/economics";
import { PUNT_AI_LIVE_CREDIT_COST } from "@/lib/punt-ai.logic";

export const PUNT_AI_ACTIONS = [
  "makePick",
  "openMatch",
  "followTeam",
  "calendar",
  "topUp",
  "comparePro",
  "share",
  "invite",
] as const;
export type PuntAiAction = (typeof PUNT_AI_ACTIONS)[number];

/** True only when the credits a member bought and used in 30 days would have cost at least a month of Pro. */
export function proWouldCostLess(paidCreditsSpent: number): boolean {
  const cheapest = Math.min(...PACKS.map((p) => p.price / p.credits));
  return paidCreditsSpent * cheapest >= PRO_MONTHLY_PRICE;
}

export type ActionState = {
  /** A break, self-exclusion, pause or a gambling-harm sign in this chat: no actions at all. */
  quiet: boolean;
  plan: "unlimited" | "pro" | "credits";
  balance: number;
  proCheaper: boolean;
  match: { kickoffAt: string; picked: boolean; followingHome: boolean } | null;
  rating?: 1 | -1 | undefined;
  now: Date;
};

/** At most two: the first is the primary one. */
export function choosePuntAiActions(s: ActionState): PuntAiAction[] {
  if (s.quiet) return [];
  const out: PuntAiAction[] = [];
  const upcoming = s.match !== null && Date.parse(s.match.kickoffAt) > s.now.getTime();
  if (s.match) out.push(upcoming && !s.match.picked ? "makePick" : "openMatch");
  if (s.plan === "credits" && s.balance < PUNT_AI_LIVE_CREDIT_COST * 2) out.push("topUp");
  else if (s.plan === "credits" && s.proCheaper) out.push("comparePro");
  if (s.rating === 1) out.push("invite");
  if (upcoming && s.match && !s.match.followingHome) out.push("followTeam");
  if (upcoming) out.push("calendar");
  out.push("share");
  return out.slice(0, 2);
}

const stamp = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, "");

/** A calendar entry for the kick-off, made in the browser. */
export function kickoffCalendar(m: {
  id: string;
  home: string;
  away: string;
  kickoffAt: string;
}): string {
  const start = new Date(m.kickoffAt);
  const clean = (v: string) => v.replace(/[\r\n]+/g, " ").replace(/([,;\\])/g, "\\$1");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Puntr//PUNT AI//EN",
    "BEGIN:VEVENT",
    `UID:${m.id}@puntr.co.za`,
    `DTSTAMP:${stamp(start)}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(new Date(start.getTime() + 2 * 3_600_000))}`,
    `SUMMARY:${clean(`${m.home} vs ${m.away}`)}`,
    `URL:https://puntr.co.za/match/${m.id}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

/** A sponsored card follows the 3rd answer of a visit and the 8th: every 5th after the first, two at most. */
export const sponsorFollows = (answer: number) => answer === 3 || answer === 8;
