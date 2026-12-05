import { PARTNERS_EMAIL, PARTNERS_WHATSAPP } from "@/lib/ambassadors/library";
import { buildEmail } from "@/lib/email/founding-shared";

export interface AmbassadorMessage {
  event: string;
  name: string;
  data: Record<string, unknown>;
  referralCode: string | null;
  discountCode: string | null;
  trialStart: string | null;
  trialEnd: string | null;
}

const DASHBOARD = "https://puntr.co.za/partners/dashboard";
const rand = (value: unknown) => `R${Number(value ?? 0).toFixed(2)}`;

function content(m: AmbassadorMessage): { subject: string; paragraphs: string[] } | null {
  switch (m.event) {
    case "welcome":
      return {
        subject: "Welcome to the Puntr ambassador programme",
        paragraphs: [
          "Your ambassador workspace is ready. Sign in with your Puntr account to see your figures, documents and marketing materials.",
          m.referralCode
            ? `Your referral link: https://puntr.co.za/?ref=${encodeURIComponent(m.referralCode)}`
            : "Your referral link will appear on your dashboard once it is issued.",
          ...(m.discountCode
            ? [
                `Your discount code: ${m.discountCode} (25% off a new member's first Puntr Pro month).`,
              ]
            : []),
          ...(m.trialStart && m.trialEnd
            ? [`Your trial runs from ${m.trialStart} to ${m.trialEnd}.`]
            : []),
          "Label promotional posts as Ad, speak only to adults and never suggest winnings or profit.",
        ],
      };
    case "referral_registered":
      return {
        subject: "New referral registered",
        paragraphs: ["A new member joined through your referral."],
      };
    case "first_pro":
      return {
        subject: "Your first Puntr Pro conversion",
        paragraphs: ["A member you referred made a first Puntr Pro payment."],
      };
    case "first_commission":
      return {
        subject: "Your first commission is recorded",
        paragraphs: [
          `A commission of ${rand(m.data["amount"])} is recorded and pending review. Pending amounts can be rejected or reversed.`,
        ],
      };
    case "commission_approved":
      return {
        subject: "Commission approved",
        paragraphs: [
          `A commission of ${rand(m.data["amount"])} was approved. It is paid under the payout terms shown on your dashboard.`,
        ],
      };
    case "payout":
      return {
        subject: "Payout recorded",
        paragraphs: [
          `Puntr recorded a payout of ${rand(m.data["amount"])} with reference ${String(m.data["reference"] ?? "")}.`,
        ],
      };
    case "weekly_summary":
      return {
        subject: "Your weekly ambassador summary",
        paragraphs: ["Your referrals, activity and earnings for last week are on your dashboard."],
      };
    case "trial_expiring":
      return {
        subject: "Your ambassador trial ends soon",
        paragraphs: [`Your trial ends on ${String(m.data["ends"] ?? m.trialEnd ?? "")}.`],
      };
    case "milestone":
      return {
        subject: "Target reached",
        paragraphs: [`You reached this month's target for ${String(m.data["target"] ?? "")}.`],
      };
    default:
      return null;
  }
}

/** Null for an unknown event, so nothing half-written is ever sent. */
export function ambassadorEmail(m: AmbassadorMessage) {
  const c = content(m);
  if (!c) return null;
  const first = m.name.trim().split(/\s+/)[0] ?? "";
  return buildEmail({
    subject: c.subject,
    preheader: c.paragraphs[0]?.slice(0, 120) ?? c.subject,
    heading: c.subject,
    greeting: first ? `Hi ${first},` : "Hi,",
    paragraphs: [...c.paragraphs, `Questions: ${PARTNERS_EMAIL} or WhatsApp ${PARTNERS_WHATSAPP}.`],
    cta: { label: "Open your dashboard", url: DASHBOARD },
    sign: ["The Puntr team", "Predict smarter. Prove it."],
    reason: "You are receiving this because you are in the Puntr Brand Ambassador programme.",
  });
}

/** Minutes to wait before the next try; the database stops after five attempts. */
export const retryMinutes = (attempts: number) =>
  Math.min(24 * 60, 15 * 4 ** Math.max(0, attempts - 1));
