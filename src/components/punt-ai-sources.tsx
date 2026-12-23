import { ChevronDown, ExternalLink, Layers } from "lucide-react";
import { useTranslation } from "react-i18next";

export type PuntAiSource = { title: string; url: string; domain?: string };

/** The sources behind an answer, folded into one bar with a count. */
export function PuntAiSources({
  sources,
  numbered,
}: {
  sources: PuntAiSource[];
  numbered: boolean;
}) {
  const { t } = useTranslation("punt-ai");
  return (
    <details className="group mt-3 border border-border">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 text-xs font-bold [&::-webkit-details-marker]:hidden">
        <Layers className="size-3.5 text-primary" aria-hidden="true" />
        {t(numbered ? "sourcesCited" : "sources")}
        <span className="rounded-full ml-auto bg-primary/10 px-2 py-0.5 text-[11px] text-primary">
          {t("sourceCount", { count: sources.length })}
        </span>
        <ChevronDown className="size-3.5 transition-transform group-open:rotate-180" />
      </summary>
      <ol className="divide-y divide-border border-t border-border">
        {sources.map((source, index) => {
          const external = source.url.startsWith("http");
          return (
            <li key={source.url}>
              <a
                href={source.url}
                target={external ? "_blank" : undefined}
                rel={external ? "noopener noreferrer" : undefined}
                className="flex items-center gap-2 px-3 py-2 text-xs hover:text-primary"
              >
                {numbered && <span className="font-bold text-primary">[{index + 1}]</span>}
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">
                    {source.title.replace(/[*#]/g, "")}
                  </span>
                  {source.domain && (
                    <span className="block truncate text-[11px] text-muted-foreground">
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
