import { Link } from "@tanstack/react-router";
import { Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { usePuntPicksStatus } from "@/hooks/use-puntpicks-status";
import { cn } from "@/lib/utils";

import type { PuntPicksPlacement } from "@/lib/puntpicks";
export type { PuntPicksPlacement };

/**
 * Entry point to PuntPicks. Shows only to members who can use it (switched on, 18+ attested, not on a break), with
 * no countdown or pressure wording, no bookmaker link and no sponsored unit.
 */
export function PuntPicksPrompt({
  placement,
  fixtureId,
  className,
}: {
  placement: PuntPicksPlacement;
  fixtureId?: string | undefined;
  className?: string;
}) {
  const { t } = useTranslation("puntpicks");
  const status = usePuntPicksStatus();
  if (status?.state !== "ready") return null;
  const to = fixtureId ? { fixture: fixtureId } : placement === "discover" ? { mode: "top5" as const } : {};
  return (
    <section
      className={cn("card-surface flex flex-col gap-3 border-l-4 border-primary p-4 sm:flex-row sm:items-center sm:justify-between", className)}
      aria-label={t("prompt.aria")}
    >
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center bg-primary-soft text-primary">
          <Sparkles className="size-4" aria-hidden />
        </span>
        <div>
          <h2 className="text-base font-bold">{t(`prompt.${placement}.title`)}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{t(`prompt.${placement}.body`)}</p>
        </div>
      </div>
      <Button asChild size="sm" className="shrink-0">
        <Link to="/puntpicks" search={to}>
          {t(`prompt.${placement}.cta`)}
        </Link>
      </Button>
    </section>
  );
}
