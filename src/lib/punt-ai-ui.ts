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

/** Where the member left the tab, as a share of the screen height, kept clear of header and bottom actions. */
export function clampTabPosition(value: number): number {
  return Number.isFinite(value) ? Math.min(0.72, Math.max(0.18, value)) : 0.5;
}
