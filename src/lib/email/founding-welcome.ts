/**
 * Welcome email, sent once to each new member who opted in to updates (founding_welcome_sends keeps the record; the
 * file and table keep their original names). Marketing email. Nothing here implies profit or a guaranteed result.
 * English only, relative imports only.
 */
import { firstName } from "../launch";
import { buildEmail, tracked } from "./founding-shared";

export const FOUNDING_WELCOME_SUBJECT = "Welcome to Puntr";

export interface FoundingWelcomeInput {
  name: string;
  unsubscribeUrl: string;
}

export function renderFoundingWelcomeEmail({ name, unsubscribeUrl }: FoundingWelcomeInput) {
  const first = firstName(name);
  return buildEmail({
    subject: FOUNDING_WELCOME_SUBJECT,
    preheader: "Predict smarter. Prove it. Your record starts with your first pick.",
    heading: "Welcome to Puntr",
    greeting: first ? `Hi ${first},` : "Hi,",
    paragraphs: [
      "Your account is ready. Puntr is a free football prediction community where your record speaks for itself: every pick is locked before kick-off, graded after the final whistle and kept on your public profile, hits and misses alike.",
    ],
    bullets: [
      {
        title: "Make your call",
        body: "Pick a match and post your prediction before kick-off. Picks are free.",
      },
      {
        title: "Climb the leaderboards",
        body: "Weekly and all-time rankings are built only on settled picks.",
      },
      {
        title: "Earn PuntPoints",
        body: "Collect points for taking part and redeem them for vouchers and perks. PuntPoints have no cash value.",
      },
      {
        title: "Invite a friend",
        body: "When a friend joins through your invite and posts a first pick, you both earn PuntPoints after 7 days.",
      },
      {
        title: "Use the toolkit",
        body: "PUNT AI and our football tools help you think a match through. Some features use Puntr Pro or credits.",
      },
    ],
    cta: { label: "Make your first pick", url: tracked("/predictions", "welcome") },
    afterCta: [
      "Past results never predict future ones. Reply to this email with ideas, questions or anything that does not feel right.",
    ],
    sign: ["Michael", "Founder, Puntr"],
    hero: "brand",
    unsubscribeUrl,
    reason: "You are getting this because you joined Puntr and opted in to updates.",
  });
}
