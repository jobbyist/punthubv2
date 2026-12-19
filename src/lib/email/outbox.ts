import { buildEmail } from "./founding-shared";

/**
 * Renders an outbox message (written by an admin in /admin > Users) in the shared Puntr layout. Plain text in, so
 * nothing an admin types becomes HTML: blank lines split paragraphs, and the builder escapes every paragraph.
 */
export interface OutboxLayout {
  heading?: string | null;
  cta?: { label: string; url: string } | null;
  unsubscribeUrl?: string;
  reason?: string;
}

/** For the one reminder to someone who has not finished creating an account. */
export const UNFINISHED_SIGNUP_REASON =
  "You are receiving this because a Puntr sign-up was started with this email address.";

export function outboxEmail(
  subject: string,
  body: string,
  layout: OutboxLayout = {},
): { html: string; text: string } {
  const paragraphs = body
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  const built = buildEmail({
    subject,
    preheader: paragraphs[0]?.slice(0, 120) ?? subject,
    heading: layout.heading || subject,
    greeting: "Hi,",
    paragraphs,
    sign: ["The Puntr team", "puntr.co.za"],
    ...(layout.cta ? { cta: layout.cta } : {}),
    ...(layout.unsubscribeUrl ? { unsubscribeUrl: layout.unsubscribeUrl } : {}),
    reason:
      layout.reason ??
      (layout.unsubscribeUrl
        ? "You are receiving this because you agreed to marketing email from Puntr."
        : "You are receiving this because you have a Puntr account."),
  });
  return { html: built.html, text: built.text };
}

/**
 * The one NO PUNT INTENDED. waiting-list email (owner, 19 Dec 2026): queued in email_outbox with event_key
 * `npi-waitlist:<issue slug>:<waitlist row id>` (event keys are unique, so one per address) to the addresses that asked for it. Gives the right reason line and a button to the issue.
 */
export function npiWaitlistLayout(
  eventKey: string | null | undefined,
): { reason: string; cta: { label: string; url: string } } | null {
  const m = /^npi-waitlist:([a-z0-9-]{3,80})(?::[a-z0-9-]{1,40})?$/.exec(eventKey ?? "");
  if (!m) return null;
  return {
    reason:
      "You are receiving this because you joined the NO PUNT INTENDED. waiting list and asked for one email when Vol. 1 was out. It's the only email we'll send you about it.",
    cta: { label: "Read Vol. 1", url: `https://puntr.co.za/no-punt-intended/${m[1]}` },
  };
}
