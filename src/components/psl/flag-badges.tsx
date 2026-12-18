import { useTranslation } from "react-i18next";

import { pslFlags, type PslFlag } from "@/lib/psl/flags";
import { cn } from "@/lib/utils";

/** Every flag that has copy under `flags.*` in the match namespace (a test checks each one). */
export const PSL_FLAG_KEYS: readonly PslFlag[] = [
  "soweto-derby",
  "derby-week",
  "big-club",
  "finale",
];

/** Small labels for derby and big-club fixtures. Renders nothing for an ordinary fixture. */
export function PslFlagBadges({
  fixture,
  className,
}: {
  fixture: { competition: string; home: string; away: string; kickoff_at: string };
  className?: string;
}) {
  const { t } = useTranslation("match");
  const flags = pslFlags(fixture);
  if (flags.length === 0) return null;
  return (
    <span className={cn("flex flex-wrap items-center gap-1.5", className)}>
      {flags.map((f) => (
        <span
          key={f}
          className={cn(
            "px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide",
            f === "soweto-derby" || f === "derby-week"
              ? "bg-ink text-ink-foreground"
              : "bg-primary-soft text-primary",
          )}
        >
          {t(`flags.${f}`)}
        </span>
      ))}
    </span>
  );
}
