import { createFileRoute } from "@tanstack/react-router";
import { Check, Lock } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { ArenaFailed, ArenaLoading, ArenaMessage } from "@/components/fantasy-arena/arena-parts";
import { useArenaSport } from "@/components/fantasy-arena/arena-sport";
import { CardDialog } from "@/components/fantasy-arena/cards/card-dialog";
import { CardPicture } from "@/components/fantasy-arena/cards/card-view";
import type { MyCards } from "@/lib/arena-cards/data";
import { cardNumber } from "@/lib/arena-cards/pack";
import { arenaRpc } from "@/lib/fantasy-access";
import { useArena } from "@/lib/fantasy-arena";
import { points } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/fantasy-arena/play/cards")({ component: CardsPage });

/** While cards are off, the page says so instead of failing. */
const load = () =>
  arenaRpc<MyCards>("fantasy_my_cards")
    .then((mine) => ({ mine }))
    .catch((e: { message?: string }) => {
      if (e.message === "cards_closed") return { mine: null };
      throw e;
    });

/** Every card of the sport you are on: yours, the ones you can unlock now, and the ones you are playing towards. */
function CardsPage() {
  const { t } = useTranslation("fantasy-arena");
  const sport = useArenaSport();
  const [open, setOpen] = useState<string | null>(null);
  const { data, failed, reload } = useArena(load, "cards");
  if (failed) return <ArenaFailed onRetry={reload} />;
  if (!data) return <ArenaLoading />;
  const { mine } = data;
  if (!mine) return <ArenaMessage title={t("cards.title")} body={t("cards.closed")} />;

  const cards = mine.cards.filter((c) => c.sport === sport);
  const spend = mine.spend[sport] ?? 0;
  const held = cards.filter((c) => c.number !== null).length;
  const chosen = mine.cards.find((c) => c.slug === open) ?? null;
  return (
    <div className="space-y-5">
      <header className="flex items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[28px] font-black tracking-[-0.03em]">
            {t("cards.title")}
          </h1>
          <p className="max-w-[46ch] text-[15px] text-muted-foreground">
            {t(`cards.lead.${sport}`)}
          </p>
        </div>
        <p className="shrink-0 text-right leading-none" aria-live="polite">
          <span
            key={spend}
            className="arena-pop block font-display text-4xl font-black text-primary tnum"
          >
            {points(spend)}
          </span>
          <span className="text-[13px] text-muted-foreground">{t("cards.toSpend")}</span>
        </p>
      </header>
      {cards.length === 0 ? (
        <ArenaMessage title={t("cards.comingTitle")} body={t("cards.comingBody")} />
      ) : (
        <>
          <p className="text-sm font-semibold">
            {t("cards.held", { count: held, total: cards.length })}
          </p>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {cards.map((c, i) => {
              const yours = c.number !== null;
              const ready = !yours && c.left > 0 && spend >= c.price;
              return (
                <li key={c.slug}>
                  <button
                    type="button"
                    onClick={() => setOpen(c.slug)}
                    className={cn(
                      "flex size-full flex-col items-center rounded-3xl bg-card p-3 pb-4 text-center transition-colors hover:bg-muted motion-reduce:transition-none sm:p-5",
                      yours && "ring-2 ring-primary/60",
                    )}
                  >
                    <CardPicture
                      slug={c.slug}
                      dim={!yours && !ready}
                      delay={i * 0.8}
                      className="w-full max-w-[230px]"
                    />
                    <span className="mt-4 font-display text-base font-extrabold sm:text-lg">
                      {c.name}
                    </span>
                    <span className="text-[13px] text-muted-foreground">{c.club}</span>
                    {yours ? (
                      <span className="mt-2 inline-flex items-center gap-1.5 text-sm font-bold text-primary tnum">
                        <Check className="size-4" aria-hidden />
                        {t("cards.yours", { number: cardNumber(c.number ?? 0) })}
                      </span>
                    ) : c.left < 1 ? (
                      <span className="mt-2 text-sm font-semibold">{t("cards.allTaken")}</span>
                    ) : ready ? (
                      <span className="mt-2 rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground">
                        {t("cards.unlock", { points: points(c.price) })}
                      </span>
                    ) : (
                      <span className="mt-2 w-full max-w-[190px] space-y-1.5">
                        <span className="flex items-center justify-center gap-1.5 text-sm font-semibold tnum">
                          <Lock className="size-3.5" aria-hidden />
                          {t("cards.progress", { now: points(spend), target: points(c.price) })}
                        </span>
                        <span className="block h-2 overflow-hidden rounded-full bg-muted">
                          <span
                            className="block h-full rounded-full bg-primary"
                            style={{ width: `${Math.min(100, (spend / c.price) * 100)}%` }}
                          />
                        </span>
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
      <div className="space-y-1 text-sm text-muted-foreground">
        <p>{t("cards.rule")}</p>
        <p>{t("cards.soon")}</p>
      </div>
      <CardDialog
        card={chosen}
        holder={mine.username}
        offer={
          chosen
            ? { spend: mine.spend[chosen.sport] ?? 0, left: chosen.left, onUnlocked: reload }
            : undefined
        }
        onClose={() => setOpen(null)}
      />
    </div>
  );
}
