/**
 * Small, pure helpers for where a new member arrived from (Meta Ads onboarding fixes, 19 Dec 2026).
 *
 * - In-app browsers (Facebook, Instagram, Messenger, TikTok, Snapchat) are where most social-ad clicks open.
 *   Google blocks its sign-in inside them ("disallowed_useragent"), so the Google button is hidden there and the
 *   email code (which works everywhere) is the only route.
 * - A sign-up that started on a league invite (/join?next=/l/CODE) takes the short path: join that league, then
 *   straight to the Matchday Hub to make picks.
 */
import { LEAGUE_CODE } from "@/lib/leagues-data";

const IN_APP =
  /FBAN|FBAV|FB_IAB|FBIOS|FB4A|Instagram|Messenger|musical_ly|BytedanceWebview|TikTok|Snapchat/i;

export function isInAppBrowser(userAgent: string | null | undefined): boolean {
  return !!userAgent && IN_APP.test(userAgent);
}

/** The league invite code when the sign-up was sent here from /l/CODE, otherwise null. */
export function leagueCodeFromNext(next: string | null | undefined): string | null {
  const m = /^\/l\/([A-Za-z0-9]{4,12})\/?$/.exec(next ?? "");
  const code = m?.[1]?.toUpperCase();
  return code && LEAGUE_CODE.test(code) ? code : null;
}
