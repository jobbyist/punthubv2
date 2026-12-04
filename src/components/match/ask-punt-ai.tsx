import { ArrowUp } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { PuntAiLogo } from "@/components/punt-ai-logo";
import { openPuntAi } from "@/lib/punt-ai-events";
import { useSession } from "@/components/session";
import { getPuntAiStatus } from "@/lib/punt-ai-member.functions";

/** Ask PUNT AI about one match, from its analytics drawer. Hidden while PUNT AI is switched off. */
export function AskPuntAi({
  home,
  away,
  onAsk,
}: {
  home: string;
  away: string;
  onAsk: () => void;
}) {
  const { t } = useTranslation("punt-ai");
  const { isAdmin } = useSession();
  const [enabled, setEnabled] = useState(false);
  const [question, setQuestion] = useState("");
  useEffect(() => {
    void getPuntAiStatus()
      .then((s) => setEnabled(s.enabled))
      .catch(() => setEnabled(false));
  }, []);
  if (!enabled && !isAdmin) return null;

  const ask = (value: string) => {
    onAsk();
    // The drawer is modal: let it close before the chat opens.
    window.setTimeout(() => openPuntAi(value, true), 200);
  };

  return (
    <section className="border-2 border-ink">
      <div className="border-b-4 border-primary bg-ink p-3 text-ink-foreground">
        <PuntAiLogo onInk />
        <p className="mt-2 text-xs text-ink-foreground/70">{t("match.lead")}</p>
      </div>
      <div className="space-y-2 p-3">
        {(["preview", "news", "form"] as const).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => ask(t(`match.${key}.question`, { home, away }))}
            className="w-full border border-border px-3 py-2 text-left text-sm font-semibold hover:border-primary hover:text-primary"
          >
            {t(`match.${key}.title`)}
          </button>
        ))}
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (question.trim()) ask(`${home} vs ${away}: ${question.trim()}`);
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
            className="grid size-9 shrink-0 place-items-center bg-primary text-primary-foreground disabled:opacity-40"
          >
            <ArrowUp className="size-4" />
          </button>
        </form>
      </div>
    </section>
  );
}
