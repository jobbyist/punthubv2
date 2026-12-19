import { Crown, Flag, Flame, Medal, Star, Target, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";

import { ProfileBadgeSlot } from "@/components/profile/profile-badge-slot";
import { type BadgeTier, type ProfileBadge } from "@/lib/community-badges";
import { cn } from "@/lib/utils";

const ICONS: Record<string, LucideIcon> = {
  crown: Crown,
  medal: Medal,
  target: Target,
  flag: Flag,
  flame: Flame,
  star: Star,
};

/** Tier looks use the existing tokens only: green for gold, ink for silver, outline for bronze, soft green for special. */
const TIER_CLASS: Record<BadgeTier, string> = {
  gold: "border-primary bg-primary text-primary-foreground",
  silver: "border-ink bg-ink text-ink-foreground",
  bronze: "border-border bg-card text-foreground",
  special: "border-primary/40 bg-primary-soft text-primary",
};

/** A member's community badges, below their username. Renders nothing until they have earned one. */
export function ProfileBadges({ badges, className }: { badges: ProfileBadge[]; className?: string }) {
  const { t } = useTranslation("account");
  if (badges.length === 0) return null;
  return (
    <ProfileBadgeSlot {...(className ? { className } : {})}>
      <ul className="flex flex-wrap items-center gap-2" aria-label={t("record.profile.badges.label")}>
        {badges.map((b, i) => {
          const Icon = ICONS[b.icon] ?? Medal;
          const name = t(`record.profile.badges.items.${b.key}.name`);
          const description = t(`record.profile.badges.items.${b.key}.description`);
          const tier = t(`record.profile.badges.tier.${b.tier}`);
          return (
            <li
              key={b.key}
              title={`${name}: ${description}`}
              style={{ animationDelay: `${Math.min(i, 8) * 70}ms` }}
              className={cn(
                "puntr-pop inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold shadow-sm",
                TIER_CLASS[b.tier],
              )}
            >
              <Icon className="size-3.5" aria-hidden />
              <span>{name}</span>
              {b.times > 1 && <span className="opacity-80">{t("record.profile.badges.timesN", { count: b.times })}</span>}
              <span className="sr-only">{`${tier}. ${description}`}</span>
            </li>
          );
        })}
      </ul>
    </ProfileBadgeSlot>
  );
}
