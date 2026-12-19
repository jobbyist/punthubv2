import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { CompetitionBadge } from "@/components/match/competition-badge";
import { Button } from "@/components/ui/button";
import { coveredSoccerCompetitions } from "@/lib/sports/coverage";
import {
  EMPTY_FAVOURITES,
  FAVOURITE_SPORTS,
  favouriteSportLabel,
  MAX_FAVOURITES,
  fetchFavourites,
  saveFavourites,
  type Favourites,
} from "@/lib/preferences";
import { competitions } from "@/lib/sports/competitions";
import { cn } from "@/lib/utils";

const LIVE_SPORTS = new Set(["soccer"]);

/** Every covered league (same list as the League Directory), plus any favourite no longer in it so it can be removed. */
function editorCompetitions(saved: string[]): string[] {
  const covered = coveredSoccerCompetitions().map((c) => c.key as string);
  return [...covered, ...saved.filter((k) => !covered.includes(k))];
}

/** Account section: favourite sports and competitions (private). Teams are followed, not favourited. */
export function FavouritesEditor({ userId }: { userId: string }) {
  const { t } = useTranslation("favourites");
  const { t: tc } = useTranslation("common");
  const [fav, setFav] = useState<Favourites>(EMPTY_FAVOURITES);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");

  useEffect(() => {
    fetchFavourites(userId)
      .then(setFav)
      .catch((e: unknown) => console.error("favourites load failed", e));
  }, [userId]);

  const toggle = (field: "sports" | "competitions", value: string) => {
    setState("idle");
    setFav((f) => {
      const has = f[field].includes(value);
      if (!has && f[field].length >= MAX_FAVOURITES) return f;
      return { ...f, [field]: has ? f[field].filter((x) => x !== value) : [...f[field], value] };
    });
  };
  const chip = (on: boolean) =>
    cn(
      "rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
      on ? "border-ink bg-ink text-ink-foreground" : "border-border hover:border-primary",
    );

  return (
    <section
      id="favourites"
      className="card-surface mt-6 scroll-mt-24 p-5"
      aria-labelledby="fav-title"
    >
      <h2 id="fav-title" className="text-lg">
        {t("editor.title")}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">{t("editor.body")}</p>

      <fieldset className="mt-5">
        <legend className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
          {t("editor.sports")}
        </legend>
        <div className="flex flex-wrap gap-2">
          {FAVOURITE_SPORTS.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={fav.sports.includes(s)}
              onClick={() => toggle("sports", s)}
              className={chip(fav.sports.includes(s))}
            >
              {tc(`sport.${favouriteSportLabel(s)}`)}
              {!LIVE_SPORTS.has(s) && (
                <span className="ml-1.5 text-[10px] uppercase opacity-60">{t("editor.soon")}</span>
              )}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="mt-5">
        <legend className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
          {t("editor.competitions")} <span className="normal-case">· {t("editor.limit")}</span>
        </legend>
        <div className="flex flex-wrap gap-2">
          {editorCompetitions(fav.competitions).map((key) => {
            const name = competitions.find((c) => c.key === key)?.name ?? key;
            const on = fav.competitions.includes(key);
            return (
              <button
                key={key}
                type="button"
                aria-pressed={on}
                aria-label={name}
                onClick={() => toggle("competitions", key)}
                className={cn(chip(on), "py-1 pl-1.5", on && "[&_span]:text-ink-foreground")}
              >
                <CompetitionBadge name={name} />
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="mt-6 flex items-center gap-3">
        <Button
          disabled={state === "saving"}
          onClick={() => {
            setState("saving");
            saveFavourites(userId, fav)
              .then(() => setState("saved"))
              .catch((e: unknown) => {
                console.error("favourites save failed", e);
                setState("error");
              });
          }}
        >
          {state === "saving" ? t("editor.saving") : t("editor.save")}
        </Button>
        <span role="status" className="text-sm text-muted-foreground">
          {state === "saved" ? t("editor.saved") : state === "error" ? t("editor.error") : ""}
        </span>
      </div>
    </section>
  );
}
