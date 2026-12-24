import type { TFunction } from "i18next";
import { Coins, Crown, Ticket, type LucideIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { money, points } from "@/lib/format";
import { REWARD_BRANDS, type RewardTicket as TicketData } from "@/lib/reward-brands";
import { rewardImage } from "@/lib/reward-images";
import type { CatalogueReward } from "@/lib/rewards-data";
import { cn } from "@/lib/utils";

const PERK_LOOK: Record<string, { icon: LucideIcon; look: string }> = {
  credit_pack: { icon: Coins, look: "bg-mint text-mint-ink" },
  pro_pass: { icon: Crown, look: "bg-pitch text-volt" },
};

/** The short label on a value button: "R50", "10 credits", "7 days". */
function valueLabel(r: CatalogueReward, t: TFunction<"rewards">) {
  if (r.face_value_cents !== null) return money(r.face_value_cents / 100);
  const n = Number(/\d+/.exec(r.code)?.[0] ?? 0);
  if (r.category === "credit_pack") return t("page.credits", { count: n });
  if (r.category === "pro_pass") return t("page.days", { count: n });
  return null;
}

/**
 * One reward drawn as a tear-off ticket: the brand on top, a perforation, then what it costs, how far the member is
 * and one action. A brand with several values shows them as buttons instead of repeating the ticket.
 */
export function RewardTicketCard({
  ticket,
  balance,
  signedIn,
  action,
}: {
  ticket: TicketData;
  balance: number;
  signedIn: boolean;
  action: (r: CatalogueReward) => ReactNode;
}) {
  const { t } = useTranslation("rewards");
  const [chosen, setChosen] = useState(0);
  const r = ticket.items[chosen] ?? ticket.items[0]!;
  const brand = ticket.brand ? REWARD_BRANDS[ticket.brand] : null;
  const perk = PERK_LOOK[r.category ?? ""];
  const Icon = perk?.icon ?? Ticket;
  const photo = rewardImage(r.code);
  const value = valueLabel(r, t);
  const share = Math.max(0, Math.min(1, balance / r.points_cost));
  const short = r.points_cost - balance;
  const name = brand?.name ?? (ticket.items.length > 1 ? t(`category.${r.category}`) : r.title);

  return (
    <li className="flex flex-col overflow-hidden rounded-[1.375rem] bg-card">
      <div
        className={cn(
          "relative flex h-28 items-center justify-between gap-4 px-5",
          brand?.look ?? perk?.look ?? "bg-sun text-sun-ink",
        )}
      >
        {photo ? (
          <img
            src={photo}
            alt={r.title}
            width={1200}
            height={1200}
            loading="lazy"
            decoding="async"
            className="absolute inset-0 size-full object-cover"
          />
        ) : brand ? (
          <img
            src={brand.logo}
            alt={brand.name}
            width={brand.w}
            height={brand.h}
            loading="lazy"
            className={
              brand.h === brand.w ? "h-20 w-auto" : "h-8 w-auto max-w-[62%] object-contain"
            }
          />
        ) : (
          <Icon className="size-9" aria-hidden />
        )}
        {value && (
          <span
            className={cn(
              "text-right font-display text-3xl font-extrabold leading-none tnum",
              brand && "text-[#0d0d0d]",
            )}
          >
            {value}
          </span>
        )}
        {[-10, null].map((left) => (
          <span
            key={String(left)}
            aria-hidden
            className="absolute -bottom-2.5 z-10 size-5 rounded-full bg-surface"
            style={left === null ? { right: -10 } : { left }}
          />
        ))}
      </div>
      <div className="flex flex-1 flex-col gap-3 border-t-2 border-dashed border-border px-5 pb-5 pt-4">
        <div>
          <h3 className="text-lg font-extrabold leading-tight">{name}</h3>
          {r.description && (
            <p className="mt-1 text-sm leading-snug text-muted-foreground">{r.description}</p>
          )}
        </div>
        {ticket.items.length > 1 && (
          <div role="group" aria-label={t("page.values")} className="flex flex-wrap gap-1.5">
            {ticket.items.map((item, i) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={i === chosen}
                onClick={() => setChosen(i)}
                className={cn(
                  "h-11 rounded-full px-3.5 text-sm font-semibold tnum transition-colors",
                  i === chosen ? "bg-foreground text-background" : "bg-muted hover:bg-primary-soft",
                )}
              >
                {valueLabel(item, t)}
              </button>
            ))}
          </div>
        )}
        <div className="mt-auto space-y-2">
          <div className="flex items-baseline justify-between gap-3">
            <span className="font-display text-lg font-extrabold tnum">
              {t("page.points", { points: points(r.points_cost) })}
            </span>
            {signedIn && short > 0 && (
              <span className="text-[13px] text-muted-foreground tnum">
                {t("page.toGo", { points: points(short) })}
              </span>
            )}
          </div>
          {signedIn && (
            <div
              role="img"
              aria-label={t("page.progress", { percent: Math.floor(share * 100) })}
              className="h-2 overflow-hidden rounded-full bg-muted"
            >
              <div
                className="h-full rounded-full bg-primary transition-[width] duration-700"
                style={{ width: `${share * 100}%` }}
              />
            </div>
          )}
        </div>
        {action(r)}
        {r.funded_by !== "puntr" && r.sponsor && (
          <p className="text-xs text-muted-foreground">
            {t(r.funded_by === "partner" ? "catalogue.partner" : "catalogue.sponsor", {
              name: r.sponsor,
            })}
          </p>
        )}
        {r.terms && <p className="text-xs leading-snug text-muted-foreground">{r.terms}</p>}
      </div>
    </li>
  );
}
