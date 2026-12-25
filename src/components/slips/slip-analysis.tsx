import { ExternalLink } from "lucide-react";
import { useTranslation } from "react-i18next";

import type { Confidence, SlipAnalysis } from "@/lib/slips/builder";
import type { SlipPick } from "@/lib/slips/builder-state";
import { cn } from "@/lib/utils";

const BARS: Record<Confidence, number> = { low: 1, medium: 2, high: 3 };

/** PUNT AI's read of the slip: the summary, one card per pick, then how the picks connect and what could change. */
export function SlipAnalysisView({
  analysis,
  picks,
  label,
}: {
  analysis: SlipAnalysis;
  picks: readonly SlipPick[];
  label: (p: SlipPick) => string;
}) {
  const { t } = useTranslation("slips");
  return (
    <section aria-live="polite" className="puntr-rise space-y-4 text-sm">
      <h3 className="font-display text-xl font-extrabold">{t("builder.result")}</h3>
      <p className="text-base leading-relaxed">{analysis.summary}</p>
      <ul className="space-y-2">
        {analysis.legs.map((r) => {
          const p = picks.find((x) => x.fixtureId === r.fixtureId);
          return (
            <li key={r.fixtureId} className="rounded-2xl bg-muted p-4">
              {p && (
                <p className="font-semibold leading-snug">
                  {label(p)}
                  <span className="block text-[13px] font-normal text-muted-foreground">
                    {p.home} v {p.away}
                  </span>
                </p>
              )}
              <p className="mt-2 flex items-center gap-2 text-[13px] font-semibold text-primary">
                <span className="flex gap-1" aria-hidden>
                  {[1, 2, 3].map((n) => (
                    <span
                      key={n}
                      className={cn(
                        "h-1.5 w-5 rounded-full",
                        n <= BARS[r.confidence] ? "bg-primary" : "bg-border",
                      )}
                    />
                  ))}
                </span>
                {t(`builder.confidence.${r.confidence}`)}
              </p>
              <p className="mt-2 leading-relaxed">{r.note}</p>
            </li>
          );
        })}
      </ul>
      <div>
        <h4 className="font-bold">{t("builder.correlation")}</h4>
        <p className="mt-1 leading-relaxed">{analysis.correlation}</p>
      </div>
      {analysis.risks.length > 0 && (
        <div>
          <h4 className="font-bold">{t("builder.risks")}</h4>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            {analysis.risks.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </div>
      )}
      <details>
        <summary className="flex min-h-11 cursor-pointer items-center font-bold">
          {t("builder.sources")} ({analysis.sources.length})
        </summary>
        <ol className="space-y-1">
          {analysis.sources.map((s) => (
            <li key={s.url}>
              <a
                href={s.url}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="inline-flex min-h-11 items-center gap-1.5 text-primary hover:underline"
              >
                <span>
                  {s.title} <span className="text-muted-foreground">({s.domain})</span>
                </span>
                <ExternalLink className="size-3.5 shrink-0" aria-hidden />
              </a>
            </li>
          ))}
        </ol>
      </details>
      <p className="text-xs text-muted-foreground">{t("builder.disclaimer")}</p>
    </section>
  );
}
