import { Link } from "@tanstack/react-router";
import { BrainCircuit } from "lucide-react";
import { useTranslation } from "react-i18next";

import { CompetitionBadge } from "@/components/match/competition-badge";
import { PuntAiSources } from "@/components/punt-ai-sources";
import { PuntAiText } from "@/components/punt-ai-text";
import { useAsync } from "@/hooks/use-async";
import { PSL_NAME } from "@/lib/competitions/directory";
import type { LeagueFixture } from "@/lib/competitions/hub-data";
import { getPslPreviews, type PslPreview } from "@/lib/competitions/psl-previews.functions";
import { formatDate, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";

function useLanguage(): "en" | "af" {
  const { i18n } = useTranslation();
  return i18n.language.startsWith("af") ? "af" : "en";
}

function Researched({ preview }: { preview: PslPreview }) {
  const { t } = useTranslation("competitions");
  return (
    <p className="tnum text-xs text-muted-foreground">
      {t("preview.researched", {
        date: `${formatDate(preview.researchedAt)} ${formatTime(preview.researchedAt)}`,
      })}
    </p>
  );
}

/** The free PUNT AI preview on a Betway Premiership match page. Says when it will arrive if it isn't written yet. */
export function PslPreviewCard({
  fixtureId,
  initial = null,
  className,
}: {
  fixtureId: string;
  /** The English preview loaded with the page, shown in the first HTML and until the member's language loads. */
  initial?: PslPreview | null;
  className?: string;
}) {
  const { t } = useTranslation("competitions");
  const language = useLanguage();
  const { data, loading } = useAsync(
    () => getPslPreviews({ data: { fixtureIds: [fixtureId], language } }),
    [fixtureId, language],
  );
  const preview = data?.[0] ?? (data ? undefined : (initial ?? undefined));
  if (loading && !data && !initial) return null;

  return (
    <section aria-labelledby="psl-preview-title" className={cn("border-2 border-ink", className)}>
      <h2
        id="psl-preview-title"
        className="flex items-center gap-2 rounded-t-lg border-b-4 border-primary bg-ink p-3 text-sm text-ink-foreground"
      >
        <BrainCircuit className="size-4 text-primary" aria-hidden="true" />
        {t("preview.title")}
        <span className="ml-auto text-[10px] font-bold uppercase tracking-[.16em] text-primary">
          {t("preview.free")}
        </span>
      </h2>
      <div className="space-y-3 p-4 text-sm">
        {preview ? (
          <>
            <Researched preview={preview} />
            <PuntAiText text={preview.answer} limit={Number.MAX_SAFE_INTEGER} />
            <PuntAiSources sources={preview.sources} numbered />
            <p className="text-[11px] text-muted-foreground">{t("preview.note")}</p>
          </>
        ) : (
          <p className="text-muted-foreground">{t("preview.pending")}</p>
        )}
        <p className="text-[11px] text-muted-foreground">{t("preview.safety")}</p>
      </div>
    </section>
  );
}

/** Upcoming PSL fixtures with their free PUNT AI previews (a short opening, then a link to the match). */
export function PslPreviewList({
  fixtures,
  initial = [],
  className,
}: {
  fixtures: LeagueFixture[];
  /** English previews loaded with the page, shown in the first HTML and until the member's language loads. */
  initial?: PslPreview[];
  className?: string;
}) {
  const { t } = useTranslation("competitions");
  const language = useLanguage();
  const ids = fixtures.slice(0, 12).map((f) => f.id);
  const { data } = useAsync(
    () => getPslPreviews({ data: { fixtureIds: ids, language } }),
    [ids.join(","), language],
  );
  const byId = new Map((data ?? initial).map((p) => [p.fixtureId, p]));

  return (
    <section aria-labelledby="psl-previews-title" className={cn("space-y-3", className)}>
      <div>
        <h2 id="psl-previews-title" className="flex items-center gap-2 text-lg">
          <BrainCircuit className="size-5 text-primary" aria-hidden="true" />
          {t("previews.title")}
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">{t("previews.lead")}</p>
      </div>
      {fixtures.length === 0 ? (
        <p className="border border-dashed border-border p-3 text-sm text-muted-foreground">
          {t("previews.none")}
        </p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {fixtures.slice(0, 12).map((f) => {
            const p = byId.get(f.id);
            return (
              <li key={f.id} className="card-surface flex flex-col gap-2 p-4">
                <div className="flex items-center justify-between gap-2">
                  <CompetitionBadge name={PSL_NAME} showName={false} />
                  <span className="tnum text-xs text-muted-foreground">
                    {formatDate(f.kickoff_at)} · {formatTime(f.kickoff_at)}
                  </span>
                </div>
                <p className="font-display text-sm font-extrabold">
                  {f.home} <span className="text-muted-foreground">{t("vs")}</span> {f.away}
                </p>
                <p className="line-clamp-3 text-xs text-muted-foreground">
                  {p ? excerpt(p.answer) : t("previews.pending")}
                </p>
                <Link
                  to="/match/$fixtureId"
                  params={{ fixtureId: f.id }}
                  className="mt-auto text-xs font-semibold text-primary hover:underline"
                >
                  {p ? t("previews.read") : t("previews.predict")}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** First sentences of a preview, without the source markers like [1]. */
export function excerpt(text: string, max = 220): string {
  const plain = text
    .replace(/\[\d+\]/g, "")
    .replace(/[#*_>`]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return plain.length > max ? `${plain.slice(0, max).replace(/\s+\S*$/, "")}…` : plain;
}
