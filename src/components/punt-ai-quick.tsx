import {
  Activity,
  ArrowLeftRight,
  BarChart3,
  CircleCheck,
  CirclePlay,
  Cross,
  Eye,
  Search,
  Shirt,
  TrendingUp,
  Users,
  BrainCircuit,
} from "lucide-react";
import { useTranslation } from "react-i18next";

import type { PuntAiMatch } from "@/lib/punt-ai-events";
import { QUICK_QUESTIONS } from "@/lib/punt-ai-ui";

const ICON = {
  preview: CirclePlay,
  news: Users,
  absences: Cross,
  form: BarChart3,
  h2h: ArrowLeftRight,
  lineups: Shirt,
  watch: Eye,
  trends: TrendingUp,
} as const;

/** Eight ready questions about one match, two to a row. */
export function QuickQuestions({
  match,
  disabled,
  compact = false,
  onAsk,
}: {
  match: Pick<PuntAiMatch, "home" | "away">;
  disabled?: boolean;
  compact?: boolean;
  onAsk: (question: string) => void;
}) {
  const { t } = useTranslation("punt-ai");
  const teams = { home: match.home, away: match.away };
  return (
    <div className="grid grid-cols-2 gap-2">
      {QUICK_QUESTIONS.map((key) => {
        const Icon = ICON[key];
        return (
          <button
            key={key}
            type="button"
            disabled={disabled}
            onClick={() => onAsk(t(`match.${key}.question`, teams))}
            className="rounded-2xl group flex min-w-0 items-center gap-2 border border-border bg-background p-2.5 text-left transition-colors hover:border-primary hover:bg-primary/5 disabled:opacity-50"
          >
            <Icon className="size-4 shrink-0 text-primary" aria-hidden="true" />
            <span className="min-w-0">
              <span className="block text-xs font-bold leading-tight">
                {t(`match.${key}.title`)}
              </span>
              {!compact && (
                <span className="block text-[11px] leading-tight text-muted-foreground">
                  {t(`match.${key}.hint`)}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** The opening banner of a match chat: ink, a pitch drawn in brand green, and what PUNT AI does. */
export function MatchHero({ match }: { match: PuntAiMatch }) {
  const { t } = useTranslation("punt-ai");
  const chips = [
    { key: "research", Icon: Search },
    { key: "sources", Icon: CircleCheck },
    { key: "analysis", Icon: Activity },
  ] as const;
  return (
    <div className="rounded-2xl relative -mx-4 -mt-4 overflow-hidden bg-ink px-4 py-5 text-ink-foreground">
      <svg
        viewBox="0 0 400 160"
        preserveAspectRatio="xMidYMax slice"
        className="pointer-events-none absolute inset-0 size-full text-primary opacity-30"
        aria-hidden="true"
      >
        <g fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="M-40 160 90 70h220l130 90M200 70v90" />
          <ellipse cx="200" cy="118" rx="52" ry="22" />
        </g>
      </svg>
      <div className="relative">
        <h2 className="flex gap-2 text-2xl leading-tight">
          <BrainCircuit className="mt-1 size-5 shrink-0 text-primary" aria-hidden="true" />
          {t("hero.match", { home: match.home, away: match.away })}
        </h2>
        <p className="mt-2 text-sm text-ink-foreground/80">{t("hero.matchLead")}</p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {chips.map(({ key, Icon }) => (
            <li
              key={key}
              className="rounded-full inline-flex items-center gap-1.5 border border-primary/60 bg-ink px-2 py-1 text-[11px] font-semibold"
            >
              <Icon className="size-3 text-primary" aria-hidden="true" />
              {t(`chip.${key}`)}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
