import { Link } from "@tanstack/react-router";
import { ArrowRight, Gift } from "lucide-react";
import { useTranslation } from "react-i18next";

import { cn } from "@/lib/utils";

/** The one line on why PuntPoints are worth earning. Lists only rewards that can be redeemed today. */
export function PointsValue({ className }: { className?: string }) {
  const { t } = useTranslation("rewards");
  return (
    <Link
      to="/rewards"
      className={cn(
        "rounded-2xl flex items-start gap-3 border border-primary/30 bg-primary-soft p-4 hover:border-primary",
        className,
      )}
    >
      <Gift className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
      <span className="min-w-0 flex-1 text-sm">
        <span className="block font-bold">{t("value.title")}</span>
        <span className="mt-0.5 block text-muted-foreground">{t("value.body")}</span>
        <span className="mt-1 block text-xs text-muted-foreground">{t("value.fine")}</span>
      </span>
      <ArrowRight className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
    </Link>
  );
}
