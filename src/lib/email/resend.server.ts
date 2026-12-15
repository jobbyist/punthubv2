/**
 * The Resend sender used by every transactional email. Kept free of template and i18n imports so scripts
 * (for example scripts/invite-waitlist.ts) can use it under Bun.
 *
 * Transport: direct to the Resend API with RESEND_API_KEY (Vercel). When LOVABLE_API_KEY is also set, the
 * Lovable connector gateway is used instead (Lovable-hosted preview). From: "Puntr - South Africa
 * <support@puntr.co.za>", overridable with RESEND_FROM. If Resend rejects that sender because the domain is
 * not verified yet, the send is retried once from the older verified community sender.
 */
import { applyOverride, toBrevo, type EmailKey, type EmailProvider } from "./registry";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/resend";
const RESEND_URL = "https://api.resend.com/emails";
const BREVO_URL = "https://api.brevo.com/v3/smtp/email";

/** Single inbox that receives every reply and internal notification, and the main sender. */
export const SUPPORT_INBOX = "support@puntr.co.za";
export const SENDER = `Puntr - South Africa <${SUPPORT_INBOX}>`;
/** Earlier verified sender, used only as a fallback. */
export const FALLBACK_SENDER = "Puntr Community <hello@community.puntr.co.za>";
export const REPLY_TO = SUPPORT_INBOX;

async function post(payload: Record<string, unknown>, idempotencyKey?: string) {
  const lovableApiKey = process.env["LOVABLE_API_KEY"];
  const resendApiKey = process.env["RESEND_API_KEY"];
  if (!resendApiKey) return { ok: false as const, status: 0, body: "EMAIL_NOT_CONFIGURED" };
  const viaGateway = Boolean(lovableApiKey) && !idempotencyKey;
  const headers: Record<string, string> = viaGateway
    ? {
        "Content-Type": "application/json",
        Authorization: `Bearer ${lovableApiKey}`,
        "X-Connection-Api-Key": resendApiKey,
      }
    : { "Content-Type": "application/json", Authorization: `Bearer ${resendApiKey}` };
  if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;
  const response = await fetch(viaGateway ? `${GATEWAY_URL}/emails` : RESEND_URL, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    return { ok: false as const, status: response.status, body: await response.text() };
  }
  return { ok: true as const, status: response.status, body: "" };
}

export interface SendOptions {
  idempotencyKey?: string | undefined;
  /** Which system email this is, so Admin > Emails wording and provider apply. */
  emailKey?: EmailKey;
  /** Overrides the provider chosen for the key (campaigns carry their own). */
  provider?: EmailProvider;
}

async function prepare(payload: Record<string, unknown>, options?: SendOptions) {
  if (!options?.emailKey) return { payload, provider: options?.provider ?? "resend" };
  const { emailOverride } = await import("./settings.server");
  const override = await emailOverride(options.emailKey);
  return {
    payload: override ? applyOverride(payload, override) : payload,
    provider: options.provider ?? override?.provider ?? "resend",
  };
}

/** Null when Brevo is not set up, so the caller uses Resend instead. */
async function postBrevo(payload: Record<string, unknown>) {
  const key = process.env["BREVO_API_KEY"];
  if (!key) {
    console.warn("email: Brevo is selected but BREVO_API_KEY is not set; using Resend");
    return null;
  }
  // Brevo's free plan allows 300 a day. Puntr's own cap (api_quota_limits, 295) is claimed first, like Resend's.
  const { createQuotaClaim } = await import("@/lib/quota.server");
  const claim = await (await createQuotaClaim("email:brevo-send"))("brevo");
  if (!claim.granted) return { ok: false as const, status: 429, body: EMAIL_QUOTA_REACHED };
  const response = await fetch(BREVO_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", accept: "application/json", "api-key": key },
    body: JSON.stringify(toBrevo(payload, process.env["BREVO_FROM"] || SENDER)),
  });
  // Brevo's own limit: queued senders stop and retry later instead of marking the email failed.
  if (response.status === 429 || response.status === 402)
    return { ok: false as const, status: 429, body: EMAIL_QUOTA_REACHED };
  if (!response.ok)
    return { ok: false as const, status: response.status, body: await response.text() };
  return { ok: true as const, status: response.status, body: "" };
}

/** Body returned when Puntr's own email cap is reached. Batch senders stop their run when they see it. */
export const EMAIL_QUOTA_REACHED = "EMAIL_QUOTA_REACHED";

/** Resend's own refusal once the account's daily or monthly allowance is used up (not its per-second limit). */
function resendQuotaExceeded(res: { status: number; body: string }): boolean {
  return res.status === 429 && /daily_quota_exceeded|monthly_quota_exceeded/.test(res.body);
}

/**
 * Brevo takes over while Resend's quota is used up. Anything but a delivery comes back as a quota stop, so a
 * queued email waits for the next window instead of being marked failed.
 */
async function overflowToBrevo(payload: Record<string, unknown>) {
  const sent = await postBrevo(payload).catch(() => null);
  if (sent?.ok) return sent;
  if (sent) console.error("email: Brevo fallback refused", sent.status, sent.body.slice(0, 200));
  return { ok: false as const, status: 429, body: EMAIL_QUOTA_REACHED };
}

export function isEmailQuotaStop(res: { status: number; body: string }): boolean {
  return res.status === 429 && res.body === EMAIL_QUOTA_REACHED;
}

/**
 * Every email the app sends claims one unit of the `resend` quota first (Resend's free plan: 100 a day, 3,000 a
 * month; Puntr's daily cap is 99). When the claim is refused, or Resend reports its quota is used up, the email
 * goes through Brevo until the allowance resets; without Brevo nothing is sent.
 */
export async function sendViaResend(input: Record<string, unknown>, options?: SendOptions) {
  const { payload, provider } = await prepare(input, options);
  if (provider === "brevo") {
    const sent = await postBrevo(payload);
    if (sent) return sent;
  }
  if (!process.env["RESEND_API_KEY"])
    return { ok: false as const, status: 0, body: "EMAIL_NOT_CONFIGURED" };
  const { createQuotaClaim } = await import("@/lib/quota.server");
  if (!(await (await createQuotaClaim("email:resend-send"))("resend")).granted) {
    console.warn("resend: Puntr's daily or monthly email cap is reached; trying Brevo");
    return overflowToBrevo(payload);
  }
  const from = process.env["RESEND_FROM"] || SENDER;
  const first = await post({ from, ...payload }, options?.idempotencyKey);
  if (!first.ok && resendQuotaExceeded(first)) return overflowToBrevo(payload);
  const domainProblem =
    !first.ok && (first.status === 403 || first.status === 422) && /verif|domain/i.test(first.body);
  // A caller that names its own sender ("Michael from Puntr") is never silently switched to another identity.
  if (domainProblem && from !== FALLBACK_SENDER && !payload["from"]) {
    console.warn("resend: sender domain not verified, retrying from the fallback sender");
    return post(
      { from: FALLBACK_SENDER, ...payload },
      options?.idempotencyKey ? `${options.idempotencyKey}-fallback` : undefined,
    );
  }
  return first;
}

/**
 * Sign-in, confirmation and password-reset emails from the Supabase Auth hook. They are never held back by Puntr's
 * own cap (a member must always be able to sign in), but each one still claims a unit of the `resend` quota when
 * there is room, so the marketing and service senders see the real usage and stop earlier.
 */
export async function sendAuthViaResend(input: Record<string, unknown>) {
  const { payload, provider } = await prepare(input, { emailKey: "auth" });
  if (provider === "brevo") {
    const sent = await postBrevo(payload).catch(() => null);
    // A member must always be able to sign in: any refusal falls through to Resend.
    if (sent?.ok) return sent;
  }
  if (!process.env["RESEND_API_KEY"])
    return { ok: false as const, status: 0, body: "EMAIL_NOT_CONFIGURED" };
  try {
    const { createQuotaClaim } = await import("@/lib/quota.server");
    const claim = await (await createQuotaClaim("email:resend-send"))("resend");
    if (!claim.granted && provider !== "brevo") {
      const sent = await postBrevo(payload).catch(() => null);
      if (sent?.ok) return sent;
    }
  } catch (error) {
    console.warn("resend: quota claim for an auth email failed; sending anyway", error);
  }
  const from = process.env["RESEND_FROM"] || SENDER;
  const first = await post({ from, ...payload });
  if (!first.ok && resendQuotaExceeded(first) && provider !== "brevo") {
    const sent = await postBrevo(payload).catch(() => null);
    if (sent?.ok) return sent;
  }
  const domainProblem =
    !first.ok && (first.status === 403 || first.status === 422) && /verif|domain/i.test(first.body);
  if (domainProblem && from !== FALLBACK_SENDER) {
    console.warn(
      "resend: sender domain not verified, retrying auth email from the fallback sender",
    );
    return post({ from: FALLBACK_SENDER, ...payload });
  }
  return first;
}
