import { Lock } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import "@/components/fantasy-arena/arena.css";
import { bigButton, quietButton } from "@/components/fantasy-arena/arena-parts";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { ArenaCard } from "@/lib/arena-cards/data";
import { cardNumber } from "@/lib/arena-cards/pack";
import { arenaRpc } from "@/lib/fantasy-access";
import { arenaErrorKey } from "@/lib/fantasy-arena";
import { formatDate, points } from "@/lib/format";
import { cn } from "@/lib/utils";

import { Card3D } from "./card-view";

/** What a member can do with a card they are looking at. Left out where a card is only shown, as on a profile. */
export interface CardOffer {
  /** Points this member can spend on this card's sport. */
  spend: number;
  left: number;
  onUnlocked: () => void;
}

/** One card, close up. */
export function CardDialog({
  card,
  holder,
  offer,
  onClose,
}: {
  card: ArenaCard | null;
  holder: string | null;
  offer?: CardOffer | undefined;
  onClose: () => void;
}) {
  return (
    <Dialog open={card !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="stage arena max-h-[94dvh] w-[calc(100vw-24px)] max-w-[760px] overflow-y-auto rounded-3xl border-0 p-5 sm:p-8">
        {card && <CloseUp key={card.slug} card={card} holder={holder} offer={offer} />}
      </DialogContent>
    </Dialog>
  );
}

function CloseUp({
  card,
  holder,
  offer,
}: {
  card: ArenaCard;
  holder: string | null;
  offer?: CardOffer | undefined;
}) {
  const { t } = useTranslation("fantasy-arena");
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const mine = card.number !== null;
  const boost = Number((card.boost * 100).toFixed(1));
  const short = offer ? Math.max(0, card.price - offer.spend) : 0;

  const unlock = async () => {
    setBusy(true);
    try {
      const r = await arenaRpc<{ number: number }>("fantasy_unlock_card", {
        p_card: card.slug,
        p_price: card.price,
      });
      toast.success(
        t("cards.unlocked", { player: card.name, number: cardNumber(r.number), of: card.edition }),
      );
      offer?.onUnlocked();
    } catch (e) {
      toast.error(t(arenaErrorKey(e)));
      if ((e as { message?: string } | null)?.message === "card_price_changed") offer?.onUnlocked();
    } finally {
      setBusy(false);
      setSure(false);
    }
  };

  return (
    <div className="grid grid-cols-1 items-center gap-6 sm:grid-cols-[minmax(0,1fr)_260px]">
      <Card3D
        card={card}
        holder={mine ? holder : null}
        className="mx-auto w-full max-w-[min(340px,46dvh)]"
      />
      <div className="space-y-4">
        <div>
          <DialogTitle className="font-display text-[28px] font-black tracking-[-0.03em]">
            {card.name}
          </DialogTitle>
          <DialogDescription className="text-[15px] text-muted-foreground">
            {t(`position.${card.position}`)}, {card.club}
          </DialogDescription>
        </div>
        <dl className="grid gap-3 text-[15px]">
          <div>
            <dt className="font-bold text-primary">{t("cards.boostTitle", { boost })}</dt>
            <dd className="text-muted-foreground">{t("cards.boostBody", { player: card.name })}</dd>
          </div>
          {mine && card.since && (
            <div>
              <dt className="font-bold">
                {t("cards.of", { number: cardNumber(card.number ?? 0), edition: card.edition })}
              </dt>
              <dd className="text-muted-foreground">
                {t("cards.since", { date: formatDate(card.since) })}
              </dd>
            </div>
          )}
          {!mine && offer && (
            <div>
              <dt className="font-bold">{t("cards.price", { points: points(card.price) })}</dt>
              <dd className="text-muted-foreground">
                {t("cards.left", { count: offer.left, edition: card.edition })}
              </dd>
            </div>
          )}
        </dl>
        {!mine &&
          offer &&
          (offer.left < 1 ? (
            <p className="rounded-2xl bg-muted px-4 py-3 text-[15px]">{t("errors.card_gone")}</p>
          ) : short > 0 ? (
            <p className="flex items-start gap-3 rounded-2xl bg-muted px-4 py-3 text-[15px]">
              <Lock className="mt-0.5 size-4 shrink-0" aria-hidden />
              {t(`cards.short.${card.sport}`, { count: short, points: points(short) })}
            </p>
          ) : sure ? (
            <div className="space-y-2">
              <p className="text-[15px]">
                {t("cards.sure", {
                  points: points(card.price),
                  after: points(offer.spend - card.price),
                })}
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className={cn(bigButton, "flex-1 sm:w-auto")}
                  disabled={busy}
                  onClick={() => void unlock()}
                >
                  {t(busy ? "cards.unlocking" : "cards.yes")}
                </button>
                <button
                  type="button"
                  className={cn(quietButton, "min-h-[52px]")}
                  disabled={busy}
                  onClick={() => setSure(false)}
                >
                  {t("cards.notNow")}
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className={cn(bigButton, "sm:w-full")}
              onClick={() => setSure(true)}
            >
              {t("cards.unlock", { points: points(card.price) })}
            </button>
          ))}
        <p className="text-[13px] text-muted-foreground">{t("cards.soon")}</p>
      </div>
    </div>
  );
}
