/** Pure choices behind the PUNT AI interface. Tested. */
export const QUICK_QUESTIONS = [
  "preview",
  "news",
  "absences",
  "form",
  "h2h",
  "lineups",
  "watch",
  "trends",
] as const;
export type QuickQuestion = (typeof QUICK_QUESTIONS)[number];

/** Sign-up, payment, account-safety, legal, help and About pages keep a clear screen: no floating tab (it would sit over text and buttons on a phone). */
const QUIET_PATHS = [
  "/about",
  "/join",
  "/reset-password",
  "/auth",
  "/verify",
  "/pricing",
  "/wallet",
  "/terms",
  "/privacy",
  "/cookies",
  "/refunds",
  "/affiliate-disclosure",
  "/support",
  "/responsible-play",
  "/tipster-support",
  "/unsubscribe",
  "/account",
  "/admin",
];

export function puntAiTabHiddenOn(path: string): boolean {
  return QUIET_PATHS.some(
    (p) => path === p || path.startsWith(`${p}/`) || path.startsWith(`${p}_`),
  );
}

/** Where the member left the tab, as a share of the screen height. It starts as low as it may go. */
export function clampTabPosition(value: number): number {
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 1;
}

/**
 * The tab's place on screen. Wherever it was left, it stays below the header and the notice bar over it (116px) and above the bottom bar and the
 * prompts that float over it (172px). The tab reaches about 65px either side of this point.
 */
export function tabTop(position: number): string {
  return `max(184px, min(${Math.round(clampTabPosition(position) * 1000) / 10}%, calc(100% - 238px)))`;
}
