/** Every system email Puntr sends, so Admin > Emails can reword it and choose which provider carries it. */
export const EMAIL_PROVIDERS = ["resend", "brevo"] as const;
export type EmailProvider = (typeof EMAIL_PROVIDERS)[number];

export const EMAILS = [
  { key: "auth", group: "account", name: "Sign-in, confirmation and password emails" },
  { key: "purchase_receipt", group: "account", name: "Purchase receipt with PDF" },
  { key: "outbox_message", group: "account", name: "Admin messages and account notices (queue)" },
  {
    key: "reward_redemption",
    group: "account",
    name: "Reward redemption: team alert, received, approved, declined",
  },
  { key: "feedback_update", group: "account", name: "Feedback status update" },
  { key: "ambassador_update", group: "account", name: "Brand ambassador onboarding and updates" },
  {
    key: "tipster_streak_update",
    group: "account",
    name: "Tipster Support: win-streak update on the way to unlocking",
  },
  {
    key: "tipster_unlocked",
    group: "account",
    name: "Tipster Support: unlocked, or streak complete and ID check needed",
  },
  { key: "annual_pass_confirmation", group: "annualPass", name: "Annual Pass payment link" },
  { key: "annual_pass_reminder", group: "annualPass", name: "Annual Pass reminder" },
  { key: "annual_pass_expired", group: "annualPass", name: "Annual Pass reservation expired" },
  { key: "founding_welcome", group: "founding", name: "Welcome email" },
  { key: "podcast_premiere", group: "growth", name: "Podcast premiere" },
  { key: "endorsement_outreach", group: "growth", name: "Endorsement outreach" },
  { key: "support_alert", group: "internal", name: "Support alerts to the team" },
  { key: "form_submission", group: "internal", name: "Form submissions to the team" },
  { key: "newsroom_alert", group: "internal", name: "Newsroom alert" },
] as const;

export type EmailKey = (typeof EMAILS)[number]["key"];

export function isEmailKey(value: unknown): value is EmailKey {
  return EMAILS.some((e) => e.key === value);
}

/** Personalised alerts (personalized_notification_events.event_type) that have their own email key. */
const EVENT_EMAIL_KEYS: Readonly<Record<string, EmailKey>> = {
  tipster_streak: "tipster_streak_update",
  tipster_unlocked: "tipster_unlocked",
  tipster_verify: "tipster_unlocked",
};

export function emailKeyForEvent(eventType: string | null | undefined): EmailKey | null {
  return (eventType && EVENT_EMAIL_KEYS[eventType]) || null;
}

/** Same rule as the database's notification destinations: an internal path, never auth, admin or api. */
export function isSafeInternalPath(path: string): boolean {
  return (
    path.startsWith("/") &&
    !path.startsWith("//") &&
    !/^\/(auth|admin|api)(\/|$)/i.test(path) &&
    !/%2f|%5c|\\/i.test(path)
  );
}

export interface EmailOverride {
  provider: EmailProvider;
  subject: string | null;
  heading: string | null;
  /** A note added under the heading. The rest of the email (links, codes, figures) stays generated. */
  body: string | null;
}

const esc = (v: string) =>
  v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Applies admin wording to a rendered email. `{{subject}}` in a new subject keeps the generated one. */
export function applyOverride(
  payload: Record<string, unknown>,
  override: Pick<EmailOverride, "subject" | "heading" | "body">,
): Record<string, unknown> {
  const out = { ...payload };
  const original = String(payload["subject"] ?? "");
  if (override.subject) {
    const test = /^\[TEST[^\]]*\]\s*/.exec(original)?.[0] ?? "";
    out["subject"] =
      test + override.subject.replace(/\{\{subject\}\}/g, original.slice(test.length));
  }
  let html = typeof payload["html"] === "string" ? payload["html"] : null;
  if (html && override.heading) {
    const heading = esc(override.heading);
    html = html.replace(/(<h[12]\b[^>]*>)[\s\S]*?(<\/h[12]>)/, (_m, a, b) => `${a}${heading}${b}`);
  }
  if (override.body) {
    const paragraphs = override.body
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean);
    if (html) {
      const note = paragraphs
        .map((p) => `<p style="margin:12px 0;font-size:15px;line-height:1.6;">${esc(p)}</p>`)
        .join("");
      const at = /<\/h[12]>/.exec(html);
      html = at
        ? html.slice(0, at.index + at[0].length) + note + html.slice(at.index + at[0].length)
        : note + html;
    }
    if (typeof payload["text"] === "string")
      out["text"] = `${paragraphs.join("\n\n")}\n\n${payload["text"]}`;
  }
  if (html) out["html"] = html;
  return out;
}

function address(value: string): { email: string; name?: string } {
  const m = /^\s*(.*?)\s*<([^>]+)>\s*$/.exec(value);
  return m
    ? { email: m[2]!, ...(m[1] ? { name: m[1].replace(/^"|"$/g, "") } : {}) }
    : { email: value.trim() };
}

/** Our (Resend-shaped) payload as a Brevo transactional send. */
export function toBrevo(payload: Record<string, unknown>, from: string): Record<string, unknown> {
  const to = ([] as string[]).concat(payload["to"] as string | string[]);
  const attachments = payload["attachments"] as { filename: string; content: string }[] | undefined;
  return {
    sender: address(String(payload["from"] ?? from)),
    to: to.map(address),
    subject: payload["subject"],
    ...(payload["html"] ? { htmlContent: payload["html"] } : {}),
    ...(payload["text"] ? { textContent: payload["text"] } : {}),
    ...(payload["reply_to"] ? { replyTo: address(String(payload["reply_to"])) } : {}),
    ...(payload["headers"] ? { headers: payload["headers"] } : {}),
    ...(attachments?.length
      ? { attachment: attachments.map((a) => ({ name: a.filename, content: a.content })) }
      : {}),
  };
}
