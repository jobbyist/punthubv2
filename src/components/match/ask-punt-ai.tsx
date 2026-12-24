import { ArrowUp } from "lucide-react";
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
    <section className="rounded-2xl bg-card p-5">
      <PuntAiLogo />
      <p className="mt-2 text-sm text-muted-foreground">{t("match.lead")}</p>
      <div className="mt-3 space-y-3">
        <QuickQuestions match={match} compact onAsk={ask} />
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (question.trim()) ask(`${match.home} vs ${match.away}: ${question.trim()}`);
          }}
          className="flex items-center gap-2 rounded-2xl border border-input py-1 pl-4 pr-1 focus-within:border-primary"
        >
          <input
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            maxLength={600}
            placeholder={t("match.placeholder")}
            aria-label={t("match.placeholder")}
            className="min-w-0 flex-1 bg-transparent py-2 text-base outline-none"
          />
          <button
            type="submit"
            aria-label={t("send")}
            disabled={!question.trim()}
            className="grid size-11 rounded-xl shrink-0 place-items-center bg-primary text-primary-foreground disabled:opacity-40"
          >
            <ArrowUp className="size-4" />
          </button>
        </form>
      </div>
    </section>
  );
}
