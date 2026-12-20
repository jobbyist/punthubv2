import { useNavigate } from "@tanstack/react-router";
import { ChallengeDialog } from "@/components/duels/challenge-dialog";
import { openTopUp } from "@/lib/topup";
import {
  CalendarPlus,
  CircleDollarSign,
  Crown,
  Share2,
  Swords,
  Star,
  Target,
  UserPlus,
  X,
  Zap,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { choosePuntAiActions, kickoffCalendar, type PuntAiAction } from "@/lib/punt-ai-actions";
import type { PuntAiMatch } from "@/lib/punt-ai-events";
import { trackPuntAiAction } from "@/lib/punt-ai-member.functions";
import { badgeKey } from "@/lib/badges/resolve";
import { useTeamFollows } from "@/lib/teams/follows";

const ICON = {
  makePick: Target,
  openMatch: Zap,
  followTeam: Star,
  calendar: CalendarPlus,
  topUp: CircleDollarSign,
  comparePro: Crown,
  share: Share2,
  invite: UserPlus,
} as const;

/** Up to two next steps under the latest answer. */
export function PuntAiActions({
  match,
  answer,
  quiet,
  plan,
  balance,
  proCheaper,
  picked,
  rating,
  onLeave,
}: {
  match: PuntAiMatch | null;
  answer: string;
  quiet: boolean;
  plan: "unlimited" | "pro" | "credits";
  balance: number;
  proCheaper: boolean;
  picked: boolean;
  rating?: 1 | -1 | undefined;
  onLeave: () => void;
}) {
  const { t } = useTranslation("punt-ai");
  const navigate = useNavigate();
  const follows = useTeamFollows();
  const [hidden, setHidden] = useState(false);
  const homeKey = match ? badgeKey(match.home) : "";
  const actions = follows.loaded
    ? choosePuntAiActions({
        quiet,
        plan,
        balance,
        proCheaper,
        match: match
          ? {
              kickoffAt: match.kickoffAt,
              picked,
              followingHome: !follows.available || follows.isFollowing(homeKey),
            }
          : null,
        rating,
        now: new Date(),
      })
    : [];
  const shown = hidden ? "" : actions.join(",");
  const canChallenge = Boolean(match && Date.parse(match.kickoffAt) > Date.now() + 5 * 60_000);

  useEffect(() => {
    for (const action of shown ? (shown.split(",") as PuntAiAction[]) : [])
      void trackPuntAiAction({ data: { action, kind: "cta_shown" } }).catch(() => undefined);
  }, [shown]);

  if (hidden || (!shown && !canChallenge)) return null;

  const run = async (action: PuntAiAction) => {
    void trackPuntAiAction({ data: { action, kind: "cta_click" } }).catch(() => undefined);
    if ((action === "makePick" || action === "openMatch") && match) {
      onLeave();
      void navigate({ to: "/match/$fixtureId", params: { fixtureId: match.id } });
    } else if (action === "topUp") {
      onLeave();
      openTopUp({ placement: "punt_ai_actions" });
    } else if (action === "comparePro") {
      onLeave();
      void navigate({ to: "/pricing" });
    } else if (action === "invite") {
      onLeave();
      void navigate({ to: "/referrals" });
    } else if (action === "followTeam" && match) {
      try {
        await follows.toggle({ key: homeKey, name: match.home }, "punt_ai");
        toast.success(t("action.followed", { team: match.home }));
      } catch {
        toast.error(t("action.failed"));
      }
    } else if (action === "calendar" && match) {
      const url = URL.createObjectURL(
        new Blob([kickoffCalendar(match)], { type: "text/calendar" }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = "kick-off.ics";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
    } else if (action === "share") {
      // The answer and the safety line only: never the member's name or question.
      const text = `${answer.slice(0, 900)}\n\n${t("action.shareNote")}`;
      try {
        if (navigator.share) await navigator.share({ text });
        else {
          await navigator.clipboard.writeText(text);
          toast.success(t("action.copied"));
        }
      } catch {
        // The member closed the share sheet, or the browser blocked it.
      }
    }
  };

  return (
    <div className="flex items-stretch gap-2 pl-9">
      <div className="flex min-w-0 flex-1 flex-wrap gap-2">
        {actions.map((action, index) => {
          const Icon = ICON[action];
          return (
            <button
              key={action}
              type="button"
              onClick={() => void run(action)}
              className={`inline-flex items-center gap-2 px-3 py-2 text-xs font-bold ${
                index === 0
                  ? "bg-primary text-primary-foreground hover:bg-primary/90"
                  : "border border-border bg-background hover:border-primary hover:text-primary"
              }`}
            >
              <Icon className="size-3.5" aria-hidden="true" />
              {t(`action.${action}`, { team: match?.home ?? "" })}
            </button>
          );
        })}
        {canChallenge && match && (
          <ChallengeDialog
            fixtures={[
              {
                id: match.id,
                home: match.home,
                away: match.away,
                competition: match.competition,
                kickoff_at: match.kickoffAt,
              },
            ]}
            trigger={
              <button
                type="button"
                className="inline-flex items-center gap-2 rounded-lg border border-primary/40 bg-primary/5 px-3 py-2 text-xs font-bold text-primary transition-colors hover:bg-primary/10"
              >
                <Swords className="size-3.5" aria-hidden="true" />
                Challenge this match
              </button>
            }
          />
        )}
      </div>
      <button
        type="button"
        onClick={() => setHidden(true)}
        aria-label={t("action.dismiss")}
        className="grid w-8 shrink-0 place-items-center text-muted-foreground hover:text-foreground"
      >
        <X className="size-3.5" />
      </button>
    </div>
  );
}
