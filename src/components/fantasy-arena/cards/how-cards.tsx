import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import { panel } from "@/components/fantasy-arena/arena-parts";
import { sportSearch } from "@/components/fantasy-arena/arena-sport";
import { useCardsOpen } from "@/lib/arena-cards/data";
import { usePilotAccess } from "@/lib/arena-story/data";
import type { ArenaSport } from "@/lib/fantasy-rules";
import { cn } from "@/lib/utils";

const text = "text-[15px] leading-relaxed text-muted-foreground";

/** What Arena Points are for, on How to play. It names Story Mode and cards only to members who can open them. */
export function ArenaPointsNote() {
  const { t } = useTranslation("fantasy-arena");
  const cards = useCardsOpen();
  const { story } = usePilotAccess();
  return (
    <p className={text}>
      {t(cards ? "how.arenaPointsCards" : story ? "how.arenaPointsStory" : "how.arenaPoints")}
    </p>
  );
}

export function HowCards({ sport }: { sport: ArenaSport }) {
  const { t } = useTranslation("fantasy-arena");
  const cards = useCardsOpen();
  const { story } = usePilotAccess();
  if (!cards) return null;
  return (
    <section className={cn(panel, "space-y-2")}>
      <h2 className="font-display text-xl font-extrabold tracking-tight">{t("how.cardsTitle")}</h2>
      <p className={text}>{t("how.cards")}</p>
      {story && <p className={text}>{t("how.cardsBoth")}</p>}
      <p className={text}>{t("cards.soon")}</p>
      <Link
        to="/fantasy-arena/play/cards"
        search={sportSearch(sport)}
        className="inline-flex min-h-11 items-center font-bold text-primary underline-offset-4 hover:underline"
      >
        {t("cards.see")}
      </Link>
    </section>
  );
}
