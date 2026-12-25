import { PARTNERS_EMAIL, PARTNERS_WHATSAPP } from "@/lib/ambassadors/library";
import { buildEmail, type BuiltEmailInput } from "@/lib/email/founding-shared";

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
const QUESTIONS = `Questions: ${PARTNERS_EMAIL} or WhatsApp ${PARTNERS_WHATSAPP}.`;
const rand = (value: unknown) => `R${Number(value ?? 0).toFixed(2)}`;

type Content = { subject: string; paragraphs: string[] } & Partial<
  Pick<
    BuiltEmailInput,
    "greeting" | "bullets" | "panel" | "code" | "cta" | "afterCta" | "preheader" | "heading"
  >
>;

const IMG = "/newsroom/sections";
const LABEL_POSTS =
  "When you post, label it Ad, include 18+ and 0800 006 008, speak only to adults and never suggest winnings or profit.";
const RETAILER: Record<string, string> = { ott: "OTT", takealot: "Takealot", mrd: "Mr D" };

/** "2027-01-21" as "21 January". */
const longDay = (iso: unknown) =>
  new Date(`${String(iso)}T12:00:00Z`).toLocaleDateString("en-ZA", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });

/** Sent once per ambassador when an admin starts the Festive League campaign for them. */
function festiveBrief(m: AmbassadorMessage): Content | null {
  const { from, to, inviteCode, voucher, google } = m.data;
  const targets = (m.data["targets"] ?? {}) as Record<string, number | null>;
  if (!from || !to || !inviteCode) return null;
  const join = `https://puntr.co.za/l/${String(inviteCode)}`;
  return {
    subject: "Your Puntr dashboard and Festive League plan",
    preheader: "How to log in, your co-captain role and your targets for the next 30 days.",
    heading: "Let's make the Festive League yours",
    greeting: `Hi ${m.name.trim()},`,
    paragraphs: [
      "Thank you for being one of Puntr's first brand ambassadors. The Festive League starts on 26 December and we'd love you to lead it with us. Here is how to open your dashboard, what we'd like you to aim for and what comes next for you.",
      `![Your dashboard: Festive League link, graphics and captions, live results and targets](${IMG}/ambassador-dashboard.png)`,
      "**1. Open your dashboard**",
      google
        ? "Open puntr.co.za/partners/dashboard in Chrome or Safari, tap Sign in or join, then Continue with Google. Use the Google account that received this email. Google sign-in doesn't work inside the Instagram, Facebook or TikTok app, so open the link in your phone's browser."
        : "Open puntr.co.za/partners/dashboard in Chrome or Safari, tap Sign in or join and use the email address that received this email.",
      `Your Festive League link, referral code (${m.referralCode ?? "on your dashboard"}), ready-made graphics and captions, guides and live results are all there.`,
      `![The Festive League: 26 December to 7 January, free to play, picks lock at kick-off](${IMG}/ambassador-festive.png)`,
      "**2. Join the Festive League**",
      "It is one public league for every Puntr member, from 26 December to 7 January. It's free to play and picks lock at kick-off.",
      `Join here: ${join}`,
      `When you join, you become **co-captain** of the league.${typeof voucher === "number" ? ` We'll also email you the **${voucher ? `R${voucher} ` : ""}OTT voucher** we promised, shortly after you join.` : ""}`,
      "You can take part in all Mini-League rewards too: weekly PuntPoints bonuses and the monthly R250 voucher giveaway. For the January giveaway you need an approved identity check and 15 settled picks in January, in a league where at least 4 members do the same.",
      `![Your own Mini-League: name it for your followers, share it on WhatsApp](${IMG}/ambassador-private-league.png)`,
      "**3. Start your own private league**",
      "Give your followers a table of their own at puntr.co.za/leagues. It carries on after the Festive League ends. Reply with the name you choose and we'll prepare graphics and captions for it, and help you promote it.",
      `**Your targets: ${longDay(from)} to ${longDay(to)}**`,
    ],
    bullets: [
      {
        title: `${targets["joins"]} people in the Festive League`,
        body: "Joined through your link. Try to get the first 10 in by 31 December.",
      },
      {
        title: `${targets["active"]} active players`,
        body: "People you brought in who make at least 3 picks in a week, in the Festive League or your own league.",
      },
      {
        title: `${targets["privateMembers"]} members in your private league`,
        body: "With at least 4 of them making picks every week, which unlocks weekly PuntPoints bonuses.",
      },
      {
        title: `${targets["posts"]} posts`,
        body: "About three a week. Send us the links so we can count them.",
      },
    ],
    panel: {
      title: "What happens after 30 days",
      lines: [
        `We'll go through your results with you after ${longDay(to)}. If they're strong, we'll offer you a paid monthly commission of up to R1 000 to start. The amount depends on your performance and the offer isn't automatic.`,
        "Know someone who would make a good ambassador? Introduce them to us. For each one we approve, you'll receive R50 once they've brought in 5 active players.",
      ],
      link: { label: "Join the Festive League", url: join },
    },
    afterCta: [LABEL_POSTS],
  };
}

/** Sent once, after the ambassador has joined the Festive League and an admin has saved the code. */
function festiveVoucher(m: AmbassadorMessage): Content | null {
  const code = String(m.data["code"] ?? "").trim();
  if (!code) return null;
  const retailer = RETAILER[String(m.data["retailer"])] ?? "OTT";
  const value = `R${Number(m.data["value"])}`;
  return {
    subject: `You're in! Here is your ${value} ${retailer} voucher`,
    preheader: "Thank you for joining the Festive League as co-captain.",
    heading: "Welcome to the Festive League, co-captain",
    greeting: `Hi ${m.name.trim()},`,
    paragraphs: [
      `You've joined the Festive League and you're now its co-captain. As promised, your ${value} ${retailer} voucher code is below.`,
      `![You're in, co-captain: share your link, make your picks, lead the table talk](${IMG}/ambassador-co-captain.png)`,
      "**What to do next**",
      "Copy your Festive League link from your dashboard and share it with your followers. Joins through that link count towards your targets.",
      `![Your own Mini-League: name it for your followers, share it on WhatsApp](${IMG}/ambassador-private-league.png)`,
      "Then start your own private league at puntr.co.za/leagues and tell us its name, so we can prepare graphics and captions for you.",
    ],
    code,
    afterCta: [
      `Keep this code private. It is used under ${retailer}'s own terms and can't be swapped for cash.`,
      LABEL_POSTS,
    ],
  };
}

function content(m: AmbassadorMessage): Content | null {
  switch (m.event) {
    case "festive_brief":
      return festiveBrief(m);
    case "festive_voucher":
      return festiveVoucher(m);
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
    preheader: c.paragraphs[0]?.slice(0, 120) ?? c.subject,
    heading: c.subject,
    greeting: first ? `Hi ${first},` : "Hi,",
    cta: { label: "Open your dashboard", url: DASHBOARD },
    ...c,
    // Longer emails end with their bullets, code and buttons, so the contact line follows those.
    ...(c.afterCta
      ? { afterCta: [...c.afterCta, QUESTIONS] }
      : { paragraphs: [...c.paragraphs, QUESTIONS] }),
    sign: ["The Puntr team", "Predict smarter. Prove it."],
    reason: "You are receiving this because you are in the Puntr Brand Ambassador programme.",
  });
}

/** Minutes to wait before the next try; the database stops after five attempts. */
export const retryMinutes = (attempts: number) =>
  Math.min(24 * 60, 15 * 4 ** Math.max(0, attempts - 1));
