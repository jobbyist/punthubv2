import { ArrowUp, Radio } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { PuntAiLogo } from "@/components/punt-ai-logo";
import { QuickQuestions } from "@/components/punt-ai-quick";
import { usePuntAiAvailable } from "@/hooks/use-punt-ai-available";
import { openPuntAi, type PuntAiMatch } from "@/lib/punt-ai-events";

/** Ask PUNT AI about one match, from its analytics drawer. Hidden while PUNT AI is switched off. */
export function AskPuntAi({ match, onAsk }: { match: PuntAiMatch; onAsk: () => void }) {
  const { t } = useTranslation("punt-ai");
  const available = usePuntAiAvailable();
  const [question, setQuestion] = useState("");
  if (!available) return null;

  const ask = (value: string) => {
    onAsk();
    // The drawer is modal: let it close before the PUNT AI sheet opens.
    window.setTimeout(() => openPuntAi(value, true, match), 200);
  };

  return (
    <section className="border-2 border-ink">
      <div className="rounded-t-lg border-b-4 border-primary bg-ink p-3 text-ink-foreground">
        <div className="flex items-center justify-between gap-2">
          <PuntAiLogo onInk />
          <span className="inline-flex items-center gap-1 border border-primary/60 px-2 py-0.5 text-[11px] font-bold">
            <Radio className="size-3 text-primary" aria-hidden="true" />
            {t("chip.research")}
          </span>
        </div>
        <p className="mt-2 text-xs text-ink-foreground/70">{t("match.lead")}</p>
      </div>
      <div className="space-y-2 p-3">
        <QuickQuestions match={match} compact onAsk={ask} />
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (question.trim()) ask(`${match.home} vs ${match.away}: ${question.trim()}`);
          }}
          className="flex items-center gap-2 border-2 border-ink py-1 pl-3 pr-1 focus-within:border-primary"
        >
          <input
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            maxLength={600}
            placeholder={t("match.placeholder")}
            aria-label={t("match.placeholder")}
            className="min-w-0 flex-1 bg-transparent py-1 text-base outline-none sm:text-sm"
          />
          <button
            type="submit"
            aria-label={t("send")}
            disabled={!question.trim()}
            className="rounded-xl grid size-9 shrink-0 place-items-center bg-primary text-primary-foreground disabled:opacity-40"
          >
            <ArrowUp className="size-4" />
          </button>
        </form>
      </div>
    </section>
  );
}
