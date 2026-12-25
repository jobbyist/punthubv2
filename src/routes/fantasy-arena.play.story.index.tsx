import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight, Lock } from "lucide-react";
import { useTranslation } from "react-i18next";

import {
  ArenaFailed,
  ArenaLoading,
  ArenaMessage,
  bigButton,
  panel,
} from "@/components/fantasy-arena/arena-parts";
import { Backdrop, Face, storyTitle } from "@/components/fantasy-arena/story/story-parts";
import { WALL_TILES, WallTile } from "@/components/fantasy-arena/story/story-player";
import type { StoryHome } from "@/lib/arena-story/data";
import { getStoryMedia } from "@/lib/arena-story/story.functions";
import { arenaRpc } from "@/lib/fantasy-access";
import { useArena } from "@/lib/fantasy-arena";
import { points } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/fantasy-arena/play/story/")({ component: SeasonPage });

const h2 = "font-display text-xl font-extrabold tracking-tight";

function SeasonPage() {
  const { t } = useTranslation("fantasy-arena");
  const { data, failed, reload } = useArena(async () => {
    const [home, urls] = await Promise.all([
      arenaRpc<StoryHome>("fantasy_story_home"),
      getStoryMedia({ data: { run: null } }).catch(() => ({}) as Record<string, string>),
    ]);
    return { home, urls };
  }, "story");
  if (failed) return <ArenaFailed onRetry={reload} />;
  if (!data) return <ArenaLoading />;
  const { home, urls } = data;
  const { season } = home;
  const first = home.episodes[0];
  if (!season || !first)
    return <ArenaMessage title={t("story.soonTitle")} body={t("story.soonBody")} />;
  const now =
    home.episodes.find((e) => e.run) ?? home.episodes.find((e) => !e.finished) ?? home.episodes[0]!;
  const tiles = new Set(home.unlocks.filter((u) => u.kind === "tile").map((u) => u.key));
  const comics = home.episodes.filter((e) => e.comic);
  const [lead, ...rest] = season.title.split(" ");
  return (
    <div className="mx-auto max-w-[520px] space-y-6 lg:max-w-none">
      <header className="relative h-[430px] overflow-hidden rounded-3xl bg-[#0A100C] sm:h-[480px]">
        <Backdrop set="tunnel" />
        {["hero_left", "hero_right", "hero"].map(
          (key, i) =>
            urls[key] && (
              <img
                key={key}
                src={urls[key]}
                alt=""
                className={cn(
                  "arena-in absolute bottom-16 h-[62%] w-auto max-w-none object-contain",
                  i === 0 && "left-[-12%] sm:left-[14%]",
                  i === 1 && "right-[-12%] sm:right-[14%]",
                  i === 2 && "bottom-20 left-1/2 h-[70%] -translate-x-1/2",
                )}
                style={{ animationDelay: `${0.5 + i * 0.15}s` }}
              />
            ),
        )}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-background via-background/80 to-transparent"
        />
        <div className="absolute inset-x-5 bottom-3 space-y-1.5">
          <p className="text-[15px] font-semibold text-[var(--arena-gold)]">
            {t("story.season", { number: season.number })}
          </p>
          <h1 className={cn(storyTitle, "text-[56px] !leading-[.9]")}>
            {lead}
            <br />
            {rest.join(" ")}
          </h1>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr] lg:items-start">
        <div className="space-y-6">
          {season.intro && (
            <p className="text-[17px] leading-relaxed text-[#D5DDD7]">{season.intro}</p>
          )}
          <div className="space-y-2.5">
            {now.run ? (
              <Link
                to="/fantasy-arena/play/story/run/$runId"
                params={{ runId: now.run }}
                className={cn(bigButton, "!w-full")}
              >
                {t("story.carryOn", { number: now.number })}
              </Link>
            ) : (
              <Link
                to="/fantasy-arena/play/story/$episode"
                params={{ episode: String(now.number) }}
                className={cn(bigButton, "!w-full")}
              >
                {t(now.finished ? "story.playAgain" : "story.play", { number: now.number })}
              </Link>
            )}
            <p className="text-center text-sm text-muted-foreground">{t("story.about")}</p>
          </div>
          <section className="space-y-3" aria-labelledby="story-episodes">
            <h2 id="story-episodes" className={h2}>
              {t("story.episodes")}
            </h2>
            {home.episodes.map((e) => (
              <Link
                key={e.id}
                to="/fantasy-arena/play/story/$episode"
                params={{ episode: String(e.number) }}
                className="flex items-center gap-3.5 rounded-[22px] bg-card p-3 transition-colors hover:bg-muted"
              >
                <Face src={urls[`episode_${e.number}`]} className="size-[84px] shrink-0" />
                <span className="min-w-0 flex-1 space-y-0.5">
                  <span className="block text-[13px] text-muted-foreground">
                    {t("story.episode", { number: e.number })}
                  </span>
                  <span className="block font-display text-lg font-extrabold tracking-tight">
                    {e.title}
                  </span>
                  <span className="block text-sm font-semibold text-primary">
                    {t(e.run ? "story.started" : e.finished ? "story.finished" : "story.ready")}
                  </span>
                </span>
                <ChevronRight className="size-5 shrink-0" aria-hidden />
              </Link>
            ))}
            {season.next && (
              <div className="flex items-center gap-3.5 rounded-[22px] bg-card p-3">
                <span className="grid size-[84px] shrink-0 place-items-center rounded-2xl bg-muted">
                  <Lock className="size-6 text-muted-foreground" aria-hidden />
                </span>
                <span className="space-y-0.5">
                  <span className="block font-display text-lg font-extrabold tracking-tight">
                    {season.next.title}
                  </span>
                  <span className="block text-sm text-muted-foreground">
                    {t("story.comingNext")}
                  </span>
                </span>
              </div>
            )}
          </section>
        </div>
        <div className="space-y-6">
          <section className="space-y-3" aria-labelledby="story-wall">
            <h2 id="story-wall" className={h2}>
              {t("story.wall")}
            </h2>
            <div className={cn(panel, "space-y-3")}>
              <ul className="grid grid-cols-6 gap-1.5">
                {Array.from({ length: WALL_TILES }, (_, i) => String(i + 1)).map((n) => (
                  <li
                    key={n}
                    aria-label={t(tiles.has(n) ? "story.tileFound" : "story.tileHidden", { n })}
                  >
                    {tiles.has(n) ? (
                      <WallTile n={n} className="h-9 text-base" />
                    ) : (
                      <span className="block h-9 rounded-xl border border-border bg-muted" />
                    )}
                  </li>
                ))}
              </ul>
              <p className="text-[15px] leading-relaxed text-[#D5DDD7]">{t("story.wallBody")}</p>
            </div>
          </section>
          <Link
            to="/fantasy-arena/play/story/squad"
            className="flex items-center justify-between gap-3 rounded-[20px] bg-card p-4 transition-colors hover:bg-muted"
          >
            <span>
              <span className="block text-[17px] font-bold">{t("story.squad.title")}</span>
              <span className="block text-sm text-muted-foreground">
                {t("story.squad.points", { points: points(home.points) })}
              </span>
            </span>
            <ChevronRight className="size-5" aria-hidden />
          </Link>
          {comics.map((e) => (
            <Link
              key={e.id}
              to="/fantasy-arena/play/story/comic/$runId"
              params={{ runId: e.comic! }}
              className="flex items-center justify-between gap-3 rounded-[20px] bg-card p-4 transition-colors hover:bg-muted"
            >
              <span>
                <span className="block text-[17px] font-bold">{t("story.comic.title")}</span>
                <span className="block text-sm text-muted-foreground">
                  {t("story.comic.footer", { title: e.title, number: e.number })}
                </span>
              </span>
              <ChevronRight className="size-5" aria-hidden />
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
