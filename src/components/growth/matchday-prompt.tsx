import { Link } from "@tanstack/react-router";
import { X } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { useUserContext } from "@/components/user-context";
import { trackEvent } from "@/lib/analytics";
import { getMemberSignals } from "@/lib/member-signals.functions";
import { openTopUp } from "@/lib/topup";
import { pickPrompt, type MemberSignals, type PromptKey } from "@/lib/ui-rules";

/** A dismissed prompt stays away for the rest of the day. */
const dismissId = (key: PromptKey) => `prompt:${key}:${new Date().toISOString().slice(0, 10)}`;

export function MatchdayPrompt({
  placement,
  className = "",
}: {
  placement: string;
  className?: string;
}) {
  const { t } = useTranslation("common");
  const ctx = useUserContext();
  const [signals, setSignals] = useState<MemberSignals | null>(null);

  useEffect(() => {
    setSignals(null);
    if (!ctx.isSignedIn) return;
    let live = true;
    void getMemberSignals()
      .then((s) => live && setSignals(s))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [ctx.isSignedIn]);

  const key = ctx.ready
    ? pickPrompt({
        segment: ctx.segment,
        signals,
        lastMatchId: ctx.local.lastMatchId,
        hasFavourites: ctx.hasFavourites,
        dismissed: (k) => ctx.isDismissed(dismissId(k)),
      })
    : null;

  useEffect(() => {
    if (key) trackEvent("prompt_shown", { feature: key, placement });
  }, [key, placement]);

  if (!key) return null;
  const clicked = () => trackEvent("prompt_clicked", { feature: key, placement });
  const label = t(`matchday.${key}.cta`);
  return (
    <aside className={`card-surface flex items-start gap-3 border-primary/40 p-4 ${className}`}>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold">{t(`matchday.${key}.title`)}</p>
        <p className="mt-1 text-xs text-muted-foreground">
          {t(`matchday.${key}.body`, { count: signals?.balance ?? 0 })}
        </p>
        {key === "lowBalance" ? (
          <Button
            size="sm"
            className="mt-3"
            onClick={() => {
              clicked();
              openTopUp({ placement });
            }}
          >
            {label}
          </Button>
        ) : (
          <Button asChild size="sm" className="mt-3">
            {key === "resumeMatch" ? (
              <Link
                to="/match/$fixtureId"
                params={{ fixtureId: ctx.local.lastMatchId! }}
                onClick={clicked}
              >
                {label}
              </Link>
            ) : (
              <Link to={key === "favourites" ? "/teams" : "/fixtures"} onClick={clicked}>
                {label}
              </Link>
            )}
          </Button>
        )}
      </div>
      <button
        type="button"
        aria-label={t("matchday.dismiss")}
        onClick={() => ctx.dismiss(dismissId(key))}
        className="grid size-8 shrink-0 place-items-center text-muted-foreground hover:bg-muted"
      >
        <X className="size-4" aria-hidden />
      </button>
    </aside>
  );
}
