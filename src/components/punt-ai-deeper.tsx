import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";

import { usePuntPicksStatus } from "@/hooks/use-puntpicks-status";
import { trackEvent } from "@/lib/analytics";
import { PAST_MEETINGS_CREDITS } from "@/lib/plan-catalog";
import type { PuntAiMatch } from "@/lib/punt-ai-events";
import { PUNT_AI_LIVE_CREDIT_COST } from "@/lib/punt-ai.logic";

const row =
  "flex min-h-[4.5rem] items-center justify-between gap-3 rounded-2xl bg-card px-5 py-3 text-left transition-colors hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** What else PUNT AI can do for the match being discussed, each with its price before the tap. */
export function PuntAiDeeper({ match, onLeave }: { match: PuntAiMatch; onLeave: () => void }) {
  const { t } = useTranslation("punt-ai");
  const picks = usePuntPicksStatus();
  if (Date.parse(match.kickoffAt) <= Date.now()) return null;
  const leave = (kind: string) => {
    trackEvent("punt_ai_deeper_clicked", { kind });
    onLeave();
  };
  const text = (key: "meetings" | "writeup" | "draft", price: number) => (
    <>
      <span className="min-w-0">
        <b className="block text-base">{t(`deeper.${key}`)}</b>
        <span className="block text-[13px] text-muted-foreground">{t(`deeper.${key}Body`)}</span>
      </span>
      <span className="flex shrink-0 items-center gap-1 text-sm font-bold text-primary tnum">
        {t("charged", { count: price })}
        <ChevronRight className="size-4" aria-hidden />
      </span>
    </>
  );
  return (
    <section className="space-y-2.5" aria-labelledby="punt-ai-deeper">
      <h3 id="punt-ai-deeper" className="px-1 text-base font-bold">
        {t("deeper.title")}
      </h3>
      {(["meetings", "writeup"] as const).map((key) => (
        <Link
          key={key}
          to="/match/$fixtureId"
          params={{ fixtureId: match.id }}
          hash={key}
          className={row}
          onClick={() => leave(key)}
        >
          {text(key, key === "meetings" ? PAST_MEETINGS_CREDITS : PUNT_AI_LIVE_CREDIT_COST)}
        </Link>
      ))}
      {picks?.state === "ready" && (
        <Link
          to="/puntpicks"
          search={{ fixture: match.id }}
          className={row}
          onClick={() => leave("draft")}
        >
          {text("draft", picks.prices.quick)}
        </Link>
      )}
    </section>
  );
}
