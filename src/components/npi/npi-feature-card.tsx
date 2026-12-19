import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BarChart3,
  Calculator,
  CalendarDays,
  HeartHandshake,
  Medal,
  MessageSquare,
  ReceiptText,
  ShieldCheck,
  Star,
  Swords,
  Trophy,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useTranslation } from "react-i18next";

import { Inline } from "@/components/npi/npi-blocks";
import { trackEvent } from "@/lib/analytics";
import { NPI_FEATURES, type NpiFeatureKey } from "@/lib/npi-features";

const ICONS: Record<NpiFeatureKey, LucideIcon> = {
  matchday: CalendarDays,
  leagues: Medal,
  slips: ReceiptText,
  tools: Calculator,
  tipsterSupport: HeartHandshake,
  leaderboards: Trophy,
  duels: Swords,
  puntPoints: Star,
  pools: Users,
  forum: MessageSquare,
  responsiblePlay: ShieldCheck,
};

/**
 * A Puntr feature placed between the paragraphs of a NO PUNT INTENDED. issue. Square corners, ink and green, like the
 * magazine. `text` is the issue's own line for this spot; without it the card uses the feature's standard line.
 */
export function NpiFeatureCard({
  feature,
  text,
  slug,
  position,
}: {
  feature: NpiFeatureKey;
  text?: string | undefined;
  slug: string;
  position: string;
}) {
  const { t } = useTranslation("common");
  const Icon = ICONS[feature] ?? BarChart3;
  const to = NPI_FEATURES[feature].to;
  return (
    <aside
      className="not-prose my-2 grid gap-4 rounded-2xl border border-ink bg-ink p-5 text-ink-foreground sm:grid-cols-[auto_1fr_auto] sm:items-center"
      aria-label={t(`npi.mag.feature.${feature}.title`)}
    >
      <span className="grid size-12 place-items-center bg-primary text-primary-foreground">
        <Icon className="size-6" aria-hidden />
      </span>
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-primary">
          {t("npi.mag.feature.kicker")}
        </p>
        <p className="mt-1 text-lg font-extrabold leading-snug">
          {t(`npi.mag.feature.${feature}.title`)}
        </p>
        <p className="mt-1 text-sm leading-relaxed opacity-85">
          {text ? <Inline text={text} /> : t(`npi.mag.feature.${feature}.line`)}
        </p>
      </div>
      <Link
        to={to}
        onClick={() =>
          trackEvent("npi_feature_clicked", { slug, feature, position, destination: to })
        }
        className="inline-flex h-11 items-center justify-center gap-2 bg-primary px-5 text-sm font-bold text-primary-foreground hover:bg-primary/90"
      >
        {t(`npi.mag.feature.${feature}.cta`)} <ArrowRight className="size-4" aria-hidden />
      </Link>
    </aside>
  );
}
