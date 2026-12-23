import { useState } from "react";
import { useTranslation } from "react-i18next";

import { submitPuntAiFeedback } from "@/lib/punt-ai-member.functions";

const SCORES = [
  { score: 3, key: "great", emoji: "🔥" },
  { score: 2, key: "okay", emoji: "🙂" },
  { score: 1, key: "poor", emoji: "👎" },
] as const;

/** A short check-in shown now and then in the chat. */
export function PuntAiFeedback({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation("punt-ai");
  const [score, setScore] = useState<1 | 2 | 3 | null>(null);
  const [comment, setComment] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "failed">("idle");

  const submit = async () => {
    if (!score) return;
    setState("sending");
    const result = await submitPuntAiFeedback({ data: { score, comment } }).catch(() => ({
      ok: false,
    }));
    setState(result.ok ? "sent" : "failed");
  };

  return (
    <div className="rounded-2xl border-2 border-primary bg-background p-4 text-sm">
      {state === "sent" ? (
        <div className="flex items-center justify-between gap-3">
          <p className="font-semibold">{t("feedback.thanks")}</p>
          <button type="button" onClick={onDone} className="text-xs font-bold underline">
            {t("feedback.close")}
          </button>
        </div>
      ) : (
        <>
          <p className="font-display font-extrabold">{t("feedback.title")}</p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {SCORES.map((option) => (
              <button
                key={option.key}
                type="button"
                aria-pressed={score === option.score}
                onClick={() => setScore(option.score)}
                className={`border px-2 py-2 text-xs font-bold ${
                  score === option.score
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border hover:border-primary"
                }`}
              >
                <span aria-hidden="true">{option.emoji}</span> {t(`feedback.${option.key}`)}
              </button>
            ))}
          </div>
          {score && (
            <textarea
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              maxLength={500}
              rows={2}
              placeholder={t("feedback.placeholder")}
              aria-label={t("feedback.placeholder")}
              className="rounded-2xl mt-3 w-full border border-border bg-background p-2 text-base sm:text-sm"
            />
          )}
          {state === "failed" && <p className="mt-2 text-xs">{t("feedback.failed")}</p>}
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              disabled={!score || state === "sending"}
              onClick={() => void submit()}
              className="rounded-2xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground disabled:opacity-40"
            >
              {t("feedback.send")}
            </button>
            <button type="button" onClick={onDone} className="px-3 py-2 text-xs font-bold">
              {t("feedback.later")}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
