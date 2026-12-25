import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import "@/components/fantasy-arena/arena.css";
import { useAsync } from "@/hooks/use-async";
import {
  useCardsOpen,
  type ArenaCard,
  type MemberCards,
  type MyCards,
} from "@/lib/arena-cards/data";
import { cardNumber } from "@/lib/arena-cards/pack";
import { arenaRpc } from "@/lib/fantasy-access";
import { points } from "@/lib/format";
import { cn } from "@/lib/utils";

import { CardDialog } from "./card-dialog";
import { CardPicture } from "./card-view";

/** A row of floating cards on the Arena's dark stage, with the Arena Points beside them. */
function Shelf({
  title,
  balance,
  cards,
  holder,
  mine,
  className,
}: {
  title: string;
  balance: number;
  cards: ArenaCard[];
  holder: string;
  mine: boolean;
  className?: string | undefined;
}) {
  const { t } = useTranslation("fantasy-arena");
  const [open, setOpen] = useState<ArenaCard | null>(null);
  return (
    <section
      className={cn("stage arena overflow-hidden rounded-3xl p-5 sm:p-6", className)}
      aria-labelledby="arena-cards-title"
    >
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 id="arena-cards-title" className="font-display text-xl font-extrabold tracking-tight">
            {title}
          </h2>
          <p className="text-[15px] text-muted-foreground">
            {t("cards.count", { count: cards.length })}
          </p>
        </div>
        <p className="shrink-0 text-right leading-none">
          <span className="block font-display text-4xl font-black tracking-tight text-primary tnum">
            {points(balance)}
          </span>
          <span className="text-[13px] text-muted-foreground">{t("cards.points")}</span>
        </p>
      </div>
      {cards.length > 0 ? (
        <ul className="-mx-5 mt-4 flex snap-x gap-3 overflow-x-auto px-5 pb-2 [scrollbar-width:none] sm:-mx-6 sm:px-6">
          {cards.map((c, i) => (
            <li key={c.slug} className="w-[150px] shrink-0 snap-start sm:w-[170px]">
              <button
                type="button"
                onClick={() => setOpen(c)}
                className="block w-full rounded-2xl p-1 text-center"
              >
                <CardPicture slug={c.slug} delay={i * 0.9} />
                <span className="mt-3 block truncate text-[15px] font-bold">{c.name}</span>
                <span className="block text-[13px] text-muted-foreground tnum">
                  {t("cards.of", { number: cardNumber(c.number ?? 0), edition: c.edition })}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 rounded-2xl bg-muted px-4 py-3 text-[15px]">
          {t(mine ? "cards.noneMine" : "cards.none")}
        </p>
      )}
      {mine && (
        <Link
          to="/fantasy-arena/play/cards"
          className="mt-4 inline-flex min-h-11 items-center rounded-2xl bg-primary px-5 text-sm font-bold text-primary-foreground"
        >
          {t("cards.see")}
        </Link>
      )}
      <p className="mt-4 text-[13px] text-muted-foreground">
        {t(mine ? "cards.soon" : "cards.note")}
      </p>
      <CardDialog card={open} holder={holder} onClose={() => setOpen(null)} />
    </section>
  );
}

/** The wallet's Arena part: the member's own cards and Arena Points. Nothing while cards are off. */
export function WalletCards() {
  const { t } = useTranslation("fantasy-arena");
  const open = useCardsOpen();
  const { data } = useAsync(
    () => (open ? arenaRpc<MyCards>("fantasy_my_cards") : Promise.resolve(null)),
    [open],
  );
  if (!data) return null;
  return (
    <Shelf
      title={t("cards.wallet")}
      balance={data.points}
      cards={data.cards.filter((c) => c.number !== null)}
      holder={data.username}
      mine
    />
  );
}

/** The cards on a member's profile, for signed-in members. Nothing while cards are off. */
export function ProfileCards({ username, isSelf }: { username: string; isSelf: boolean }) {
  const { t } = useTranslation("fantasy-arena");
  const open = useCardsOpen();
  const { data } = useAsync(
    () =>
      open
        ? arenaRpc<MemberCards | null>("fantasy_member_cards", { p_username: username })
        : Promise.resolve(null),
    [open, username],
  );
  // Somebody else's empty shelf is not worth the space.
  if (!data || (!isSelf && data.cards.length === 0)) return null;
  return (
    <Shelf
      title={t("cards.profile")}
      balance={data.points}
      cards={data.cards}
      holder={username}
      mine={isSelf}
      className="mt-6"
    />
  );
}
