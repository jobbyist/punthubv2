import { useState } from "react";
import { useTranslation } from "react-i18next";

import { PUNT_AI_DOWN_REASONS } from "@/lib/punt-ai.logic";
import { submitPuntAiRatingDetail } from "@/lib/punt-ai-member.functions";

type Reason = (typeof PUNT_AI_DOWN_REASONS)[number];

/** PUNT AI's reply to a thumbs up or down. A thumbs down can say what was wrong. */
export function PuntAiRatingReply({ usageId, rating }: { usageId: string; rating: 1 | -1 }) {
  const { t } = useTranslation("punt-ai");
  const [reason, setReason] = useState<Reason | null>(null);
  const [comment, setComment] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "failed">("idle");

  if (rating === 1)
    return (
      <p
        role="status"
        className="rounded-2xl mt-2 border-l-4 border-l-primary bg-muted px-3 py-2 text-xs"
      >
        {t("rate.thanksUp")}
      </p>
    );

  const submit = async () => {
    if (!reason) return;
    setState("sending");
    const result = await submitPuntAiRatingDetail({ data: { usageId, reason, comment } }).catch(
      () => ({ ok: false }),
    );
    setState(result.ok ? "sent" : "failed");
  };

  return (
    <div
      role="status"
      className="rounded-2xl mt-2 border-l-4 border-l-ink bg-muted px-3 py-2 text-xs"
    >
      {state === "sent" ? (
        <p>{t("rate.sent")}</p>
      ) : (
        <>
          <p className="font-semibold">{t("rate.thanksDown")}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {PUNT_AI_DOWN_REASONS.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={reason === value}
                onClick={() => setReason(value)}
                className={`border px-2 py-1 font-semibold ${
                  reason === value
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background hover:border-primary"
                }`}
              >
                {t(`rate.reason.${value}`)}
              </button>
            ))}
          </div>
          {reason && (
            <>
              <textarea
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                maxLength={500}
                rows={2}
                placeholder={t("rate.placeholder")}
                aria-label={t("rate.placeholder")}
                className="rounded-2xl mt-2 w-full border border-border bg-background p-2 text-base sm:text-sm"
              />
              <button
                type="button"
                disabled={state === "sending"}
                onClick={() => void submit()}
                className="rounded-2xl mt-2 bg-primary px-4 py-2 font-bold text-primary-foreground disabled:opacity-40"
              >
                {t("rate.send")}
              </button>
            </>
          )}
          {state === "failed" && <p className="mt-2">{t("feedback.failed")}</p>}
        </>
      )}
    </div>
  );
}
