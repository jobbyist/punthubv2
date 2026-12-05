import { Link } from "@tanstack/react-router";
import { ArrowRight, Compass } from "lucide-react";
import { useTranslation } from "react-i18next";

import { useSession } from "@/components/session";
import { trackEvent } from "@/lib/analytics";

/** Signed-in members only: the next matchday is one tap away. */
export function DiscoverCta({
  placement,
  className = "",
}: {
  placement: string;
  className?: string;
}) {
  const { t } = useTranslation("common");
  const { user } = useSession();
  if (!user) return null;
  return (
    <Link
      to="/discover"
      onClick={() => trackEvent("discover_cta_clicked", { placement })}
      className={`card-surface flex min-h-12 items-center justify-between gap-3 p-3 text-sm font-semibold hover:border-primary/50 ${className}`}
    >
      <span className="flex items-center gap-2">
        <Compass className="size-4 text-primary" aria-hidden />
        {t("matchday.explore")}
      </span>
      <ArrowRight className="size-4 text-primary" aria-hidden />
    </Link>
  );
}
