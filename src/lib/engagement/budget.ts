/**
 * Email send budget. Both providers are on their free tiers (checked 13 Dec 2026, see
 * claude/engagement-notifications-2026-12-13.md). Design for the lower ceiling: Resend allows 100 a day and 3,000 a
 * month; Brevo allows 300 a day. Puntr's own daily cap on Resend is 99 (api_quota_limits). Nothing is dropped: an
 * email over budget waits for the next window.
 */
export const EMAIL_LIMITS = {
  resend: { perDay: 100, perMonth: 3000, perSecond: 10, marketingContacts: 1000 },
  brevo: { perDay: 300, queuedTransactional: 1000, contacts: 100_000 },
} as const;

/** Puntr's own ceiling per day on Resend, one under the provider's. */
export const RESEND_DAILY_CAP = 99;
/** Admin is told at this share of the day's budget. */
export const BUDGET_ALERT_AT = 0.8;
/** Today's budget kept free for transactional and service email (auth, receipts, account notices). */
export const RESERVED_FOR_SERVICE = 0.5;

export type EmailClass = "auth" | "transactional" | "service" | "digest" | "marketing";

/** Lower number sends first. Auth is never deferred; marketing waits the longest. */
export const EMAIL_PRIORITY: Record<EmailClass, number> = {
  auth: 0,
  transactional: 1,
  service: 3,
  digest: 5,
  marketing: 7,
};

export function budgetShare(used: number, cap = RESEND_DAILY_CAP): number {
  return cap > 0 ? used / cap : 1;
}

export function shouldAlert(used: number, cap = RESEND_DAILY_CAP): boolean {
  return budgetShare(used, cap) >= BUDGET_ALERT_AT;
}

/**
 * Whether an email of this class may send now. Auth and transactional always may (they only defer when the provider
 * itself refuses). Service, digest and marketing leave room for the classes above them.
 */
export function mayDeliver(klass: EmailClass, used: number, cap = RESEND_DAILY_CAP): boolean {
  if (klass === "auth" || klass === "transactional") return used < cap;
  const ceiling =
    klass === "service"
      ? cap
      : klass === "digest"
        ? Math.floor(cap * 0.8)
        : Math.floor(cap * RESERVED_FOR_SERVICE);
  return used < ceiling;
}
