import { Link } from "@tanstack/react-router";
import { Star } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { FavouriteLimitError, type CompetitionFavourites } from "@/lib/competitions/favourites";
import { cn } from "@/lib/utils";

/**
 * Favourite star for one league. Writes the member's private favourites list (the same one as Account > Favourites),
 * so their Matchday card puts this league first. Signed-out visitors get a link to join.
 */
export function FavouriteLeagueButton({
  competition,
  favourites,
  source,
  size = "sm",
  className,
}: {
  competition: { key: string; name: string };
  favourites: CompetitionFavourites;
  source: string;
  size?: "sm" | "md";
  className?: string;
}) {
  const { t } = useTranslation("competitions");
  const reduce = useReducedMotion();
  const pad = size === "md" ? "h-10 px-4 text-sm" : "h-8 px-3 text-xs";
  const label = { league: competition.name };

  if (!favourites.isSignedIn)
    return (
      <Link
        to="/join"
        title={t("favourite.signIn")}
        aria-label={t("favourite.add", label)}
        onClick={(e) => e.stopPropagation()}
        className={cn(
          "inline-flex shrink-0 items-center gap-1.5 border border-border font-semibold transition-colors hover:border-primary hover:text-primary",
          pad,
          className,
        )}
      >
        <Star className="size-3.5" aria-hidden="true" />
        {t("favourite.favourite")}
      </Link>
    );

  const on = favourites.isFavourite(competition.key);
  const busy = favourites.pending === competition.key || !favourites.loaded;
  const click = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      const now = await favourites.toggle(competition.key, source);
      toast.success(t(now ? "favourite.added" : "favourite.removed", label));
    } catch (error) {
      toast.error(
        t(error instanceof FavouriteLimitError ? "favourite.limit" : "favourite.error", {
          count: favourites.max,
        }),
      );
    }
  };

  return (
    <motion.button
      type="button"
      onClick={(e) => void click(e)}
      disabled={busy}
      aria-pressed={on}
      aria-label={t(on ? "favourite.remove" : "favourite.add", label)}
      whileTap={reduce ? {} : { scale: 0.92 }}
      className={cn(
        "relative inline-flex shrink-0 items-center gap-1.5 font-semibold transition-colors disabled:opacity-70",
        pad,
        on
          ? "bg-primary text-primary-foreground hover:bg-primary/90"
          : "border border-border hover:border-primary hover:text-primary",
        className,
      )}
    >
      <Star className={cn("size-3.5", on && "fill-current")} aria-hidden="true" />
      {on ? t("favourite.favourited") : t("favourite.favourite")}
    </motion.button>
  );
}
