import { Check } from "lucide-react";
import { useTranslation } from "react-i18next";

export const JOIN_STEPS = ["account", "confirm", "profile", "favourites", "plan"] as const;
/** The shorter path for sign-ups that started on a league invite: the league is joined instead of teams and plan. */
export const JOIN_STEPS_LEAGUE = ["account", "confirm", "profile", "league"] as const;
/** The shorter path for a visitor who made a pick before signing up: it is locked instead of teams and plan. */
export const JOIN_STEPS_PICK = ["account", "confirm", "profile", "pick"] as const;
export type JoinStepKey =
  | (typeof JOIN_STEPS)[number]
  | (typeof JOIN_STEPS_LEAGUE)[number]
  | (typeof JOIN_STEPS_PICK)[number];
export type JoinPath = "full" | "league" | "pick";

/** Short steps, so new members always know how far along they are. */
export function JoinProgress({ current, path = "full" }: { current: number; path?: JoinPath }) {
  const { t } = useTranslation("auth");
  const steps: readonly JoinStepKey[] =
    path === "league" ? JOIN_STEPS_LEAGUE : path === "pick" ? JOIN_STEPS_PICK : JOIN_STEPS;
  return (
    <ol
      className={`mt-6 grid ${steps.length === 4 ? "grid-cols-4" : "grid-cols-5"} gap-1.5 sm:gap-2`}
      aria-label={t("join.progress.label")}
    >
      {steps.map((key, i) => {
        const state = i < current ? "done" : i === current ? "current" : "todo";
        return (
          <li key={key} aria-current={state === "current" ? "step" : undefined} className="min-w-0">
            <span
              className={`block h-1.5 rounded-full transition-colors duration-500 ${state === "todo" ? "bg-muted" : "bg-primary"}`}
            />
            <span
              className={`mt-1.5 flex items-center gap-1 truncate text-[11px] font-semibold ${state === "current" ? "text-foreground" : "text-muted-foreground"}`}
            >
              {state === "done" ? (
                <Check className="size-3 shrink-0 text-primary" aria-hidden />
              ) : (
                <span className="tnum">{i + 1}.</span>
              )}
              <span className="truncate">{t(`join.progress.${key}`)}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** Eyebrow, title and one line of help for a sign-up step. */
export function StepHeader({
  step,
  title,
  subtitle,
}: {
  step: number;
  title: string;
  subtitle: string;
}) {
  const { t } = useTranslation("auth");
  return (
    <div>
      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
        {t("join.stepOf", { step, total: JOIN_STEPS.length })}
      </p>
      <h2 className="mt-2 text-xl">{title}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
    </div>
  );
}
