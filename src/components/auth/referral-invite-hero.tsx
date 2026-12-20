import { Gift, Sparkles, Trophy } from "lucide-react";

import type { ReferralPreview } from "@/lib/referral-preview.functions";

export function ReferralInviteHero({
  code,
  preview,
}: {
  code: string;
  preview: ReferralPreview | null;
}) {
  const inviter = preview?.valid ? preview.referrerUsername : null;

  return (
    <section
      aria-label="Referral invitation"
      className="puntr-rise mt-6 rounded-2xl border border-primary/30 bg-primary/5 p-5 text-card-foreground sm:p-6"
    >
      <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/15 px-3 py-1 text-xs font-bold text-primary">
        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
        VIP REFERRAL INVITATION APPLIED
      </div>
      <h2 className="mt-4 text-2xl font-extrabold tracking-tight sm:text-3xl">
        {inviter ? `You've been invited by @${inviter}` : "You've been invited to join Puntr"}
      </h2>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
        Join South Africa's premier sports intelligence and prediction community. Lock in your predictions, prove your sports knowledge on an unalterable record, and climb the leaderboards.
      </p>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-primary/20 bg-background/80 p-4 shadow-sm">
          <div className="flex items-center gap-2 text-sm font-bold">
            <Gift className="h-4 w-4 text-primary" aria-hidden="true" />
            +25 PuntPoints Welcome Bounty
          </div>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Earn bonus loyalty points on your first locked prediction.
          </p>
        </div>
        <div className="rounded-xl border border-primary/20 bg-background/80 p-4 shadow-sm">
          <div className="flex items-center gap-2 text-sm font-bold">
            <Trophy className="h-4 w-4 text-primary" aria-hidden="true" />
            Monthly R250 Voucher Giveaway
          </div>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Automatic free entry to win a R250 Takealot, Mr D, or OTT voucher.
          </p>
        </div>
      </div>

      <div className="mt-4 inline-flex max-w-full items-center gap-2 rounded-full border border-primary/20 bg-background/80 px-3 py-1.5 text-xs font-semibold text-primary">
        <span aria-hidden="true">✓</span>
        <span className="truncate">Referral code {code} locked in</span>
      </div>
    </section>
  );
}
