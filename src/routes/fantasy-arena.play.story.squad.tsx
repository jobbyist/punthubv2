import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Lock } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import {
  ArenaFailed,
  ArenaLoading,
  ArenaMessage,
  bigButton,
} from "@/components/fantasy-arena/arena-parts";
import { Face, storyTitle } from "@/components/fantasy-arena/story/story-parts";
import { STAT_STEPS, stepCost, type StoryHome, type StoryPlayerCard } from "@/lib/arena-story/data";
import { ARENA_STATS, type ArenaStat } from "@/lib/arena-story/pack";
import { getStoryMedia } from "@/lib/arena-story/story.functions";
import { arenaRpc } from "@/lib/fantasy-access";
import { arenaErrorKey, useArena } from "@/lib/fantasy-arena";
import { points } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/fantasy-arena/play/story/squad")({
  component: StorySquadPage,
});

const statOf = (p: StoryPlayerCard, s: ArenaStat) => (p.stats?.[s] ?? 0) + (p.steps?.[s] ?? 0);
const overall = (p: StoryPlayerCard) =>
  Math.round(ARENA_STATS.reduce((sum, s) => sum + statOf(p, s), 0) / ARENA_STATS.length);
const level = (p: StoryPlayerCard) =>
  1 + ARENA_STATS.reduce((sum, s) => sum + (p.steps?.[s] ?? 0), 0);

function StorySquadPage() {
  const { t } = useTranslation("fantasy-arena");
  const [slug, setSlug] = useState<string | null>(null);
  const { data, failed, reload } = useArena(async () => {
    const [home, urls] = await Promise.all([
      arenaRpc<StoryHome>("fantasy_story_home"),
      getStoryMedia({ data: { run: null } }).catch(() => ({}) as Record<string, string>),
    ]);
    return { home, urls };
  }, "story-squad");
  if (failed) return <ArenaFailed onRetry={reload} />;
  if (!data) return <ArenaLoading />;
  const { home, urls } = data;
  if (!home.season || !home.squad.length)
    return (
      <ArenaMessage
        title={t("story.soonTitle")}
        body={t("story.soonBody")}
        action={
          <Link to="/fantasy-arena/play/story" className={bigButton}>
            {t("story.backToSeason")}
          </Link>
        }
      />
    );
  const open = home.squad.filter((p) => p.open);
  const locked = home.squad.filter((p) => !p.open);
  const player = open.find((p) => p.slug === slug);
  const card = "flex w-full flex-col gap-1.5 rounded-[20px] bg-card p-2 pb-3 text-left";
  return (
    <div className="mx-auto max-w-[640px] space-y-5">
      <header className="flex items-center gap-2.5">
        {player ? (
          <button
            type="button"
            onClick={() => setSlug(null)}
            aria-label={t("story.squad.back")}
            className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-card hover:bg-muted"
          >
            <ArrowLeft className="size-5" aria-hidden />
          </button>
        ) : (
          <Link
            to="/fantasy-arena/play/story"
            aria-label={t("story.backToSeason")}
            className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-card hover:bg-muted"
          >
            <ArrowLeft className="size-5" aria-hidden />
          </Link>
        )}
        <p className="flex-1 font-display font-extrabold">{t("story.squad.title")}</p>
        <p
          aria-live="polite"
          className="rounded-full bg-card px-3.5 py-2 text-[13px] font-semibold tnum"
        >
          {t("story.squad.points", { points: points(home.points) })}
        </p>
      </header>
      {player ? (
        <LevelUp
          player={player}
          face={player.art ? urls[player.art] : undefined}
          balance={home.points}
          onRaised={reload}
        />
      ) : (
        <>
          <h1 className="sr-only">{t("story.squad.title")}</h1>
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {open.map((p) => (
              <li key={p.slug}>
                <button
                  type="button"
                  className={cn(card, "transition-colors hover:bg-muted")}
                  onClick={() => setSlug(p.slug)}
                >
                  <Face src={p.art ? urls[p.art] : undefined} className="h-[92px] w-full" />
                  <span className="px-1 text-[15px] font-bold">{p.name}</span>
                  <span className="px-1 text-[13px] text-muted-foreground">
                    {t("story.squad.level", { level: level(p) })}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {locked.length > 0 && (
            <section className="space-y-3" aria-labelledby="story-locked">
              <h2
                id="story-locked"
                className="font-display text-[19px] font-extrabold tracking-tight"
              >
                {t("story.squad.locked")}
              </h2>
              <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {locked.map((p) => (
                  <li key={p.slug} className={card}>
                    <span className="grid h-[92px] place-items-center rounded-2xl bg-muted">
                      <Lock className="size-6 text-[var(--arena-gold)]" aria-hidden />
                    </span>
                    <span className="px-1 text-[15px] font-bold">{p.name}</span>
                    <span className="px-1 text-[13px] text-muted-foreground">{p.how}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}

function LevelUp({
  player,
  face,
  balance,
  onRaised,
}: {
  player: StoryPlayerCard;
  face: string | undefined;
  balance: number;
  onRaised: () => void;
}) {
  const { t } = useTranslation("fantasy-arena");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  async function raise(stat: ArenaStat) {
    setBusy(true);
    try {
      await arenaRpc("fantasy_story_raise", { p_player: player.slug, p_stat: stat });
      setNote(
        t("story.squad.raised", {
          stat: t(`story.stats.${stat}.name`),
          value: statOf(player, stat) + 1,
        }),
      );
      onRaised();
    } catch (e) {
      toast.error(t(arenaErrorKey(e)));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div>
      <div className="relative h-[260px] overflow-hidden rounded-3xl bg-[#0F3A24]">
        {face && (
          <img
            src={face}
            alt=""
            className="absolute -right-[14%] bottom-0 h-[92%] w-auto max-w-none object-contain sm:right-4"
          />
        )}
        <div className="absolute bottom-8 left-5">
          <p className="text-[15px] font-semibold text-[var(--arena-gold)]">
            {[player.club, player.number].filter(Boolean).join(", ")}
          </p>
          <p
            className="font-display text-[74px] font-black leading-[.95] tracking-[-0.055em] tnum"
            aria-label={t("story.squad.overall", { value: overall(player) })}
          >
            {overall(player)}
          </p>
        </div>
      </div>
      <div className="relative -mt-5 space-y-3 rounded-t-3xl bg-background px-1 pt-5">
        <h1 className={cn(storyTitle, "text-[27px]")}>{player.name}</h1>
        <ul className="space-y-2.5">
          {ARENA_STATS.map((s) => {
            const steps = player.steps?.[s] ?? 0;
            const cost = stepCost(steps);
            const name = t(`story.stats.${s}.name`);
            const can = cost !== null && balance >= cost;
            return (
              <li
                key={s}
                className="flex items-center gap-3 rounded-[20px] bg-card py-2.5 pl-4 pr-2.5"
              >
                <span className="min-w-0 flex-1 space-y-1.5">
                  <span className="flex justify-between font-bold">
                    <span>{name}</span>
                    <span className="tnum">{statOf(player, s)}</span>
                  </span>
                  <span aria-hidden="true" className="flex gap-1">
                    {Array.from({ length: STAT_STEPS }, (_, i) => (
                      <span
                        key={i}
                        className={cn(
                          "h-1.5 flex-1 rounded-full transition-colors duration-300",
                          i < steps ? "bg-primary" : "bg-[#2C362F]",
                        )}
                      />
                    ))}
                  </span>
                  <span className="block text-[13px] text-muted-foreground">
                    {t(`story.stats.${s}.body`)}
                  </span>
                </span>
                <button
                  type="button"
                  disabled={busy || !can}
                  onClick={() => void raise(s)}
                  aria-label={
                    cost === null
                      ? t("story.squad.fullLabel", { stat: name })
                      : t("story.squad.raise", { stat: name, cost })
                  }
                  className={cn(
                    "flex min-h-[60px] w-[84px] shrink-0 flex-col items-center justify-center rounded-2xl font-bold leading-tight",
                    can ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
                  )}
                >
                  {cost !== null && <span className="text-lg">+1</span>}
                  <span className="text-[13px]">
                    {cost === null ? t("story.squad.full") : t("story.squad.cost", { cost })}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <p aria-live="polite" className="text-center text-[15px] leading-relaxed text-[#D5DDD7]">
          {note || t("story.squad.help")}
        </p>
        <p className="text-center text-sm text-muted-foreground">{t("story.squad.earn")}</p>
      </div>
    </div>
  );
}
