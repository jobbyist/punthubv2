import { ChevronDown, ExternalLink } from "lucide-react";
import { useTranslation } from "react-i18next";

export type PuntAiSource = { title: string; url: string; domain?: string };

/** The sources behind an answer, folded into one bar with a count. */
export function PuntAiSources({
  sources,
  numbered,
  cost,
}: {
  sources: PuntAiSource[];
  numbered: boolean;
  /** Credits the answer used, shown beside the count. */
  cost?: number | undefined;
}) {
  const { t } = useTranslation("punt-ai");
  return (
    <details className="group mt-3">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 text-sm font-semibold text-primary [&::-webkit-details-marker]:hidden">
        {t("sourceCount", { count: sources.length })}
        <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
        {cost ? (
          <span className="ml-auto text-[13px] font-normal text-muted-foreground tnum">
            {t("charged", { count: cost })}
          </span>
        ) : null}
      </summary>
      <ol className="divide-y divide-border rounded-2xl bg-surface px-1">
        {sources.map((source, index) => {
          const external = source.url.startsWith("http");
          return (
            <li key={source.url}>
              <a
                href={source.url}
                target={external ? "_blank" : undefined}
                rel={external ? "noopener noreferrer" : undefined}
                className="flex items-center gap-2 min-h-11 px-3 py-2 text-[13px] hover:text-primary"
              >
                {numbered && <span className="font-bold text-primary">[{index + 1}]</span>}
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">
                    {source.title.replace(/[*#]/g, "")}
                  </span>
                  {source.domain && (
                    <span className="block truncate text-xs text-muted-foreground">
                      {source.domain}
                    </span>
                  )}
                </span>
                {external && <ExternalLink className="size-3 shrink-0" />}
              </a>
            </li>
          );
        })}
      </ol>
    </details>
  );
}
