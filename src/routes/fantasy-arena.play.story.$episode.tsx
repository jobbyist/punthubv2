import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import {
  ArenaFailed,
  ArenaLoading,
  ArenaMessage,
  bigButton,
  quietButton,
} from "@/components/fantasy-arena/arena-parts";
import { storyTitle } from "@/components/fantasy-arena/story/story-parts";
import type { StoryHome } from "@/lib/arena-story/data";
import type { StoryRun } from "@/lib/arena-story/engine";
import { arenaRpc } from "@/lib/fantasy-access";
import { arenaErrorKey, useArena } from "@/lib/fantasy-arena";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/fantasy-arena/play/story/$episode")({
  component: EpisodePage,
});

/** Free or full, with the price in the button before anything is taken. */
function EpisodePage() {
  const { t } = useTranslation("fantasy-arena");
  const { episode: param } = Route.useParams();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"free" | "full">("free");
  const [busy, setBusy] = useState(false);
  const { data, failed, reload } = useArena(
    () => arenaRpc<StoryHome>("fantasy_story_home"),
    "story-entry",
  );
  if (failed) return <ArenaFailed onRetry={reload} />;
  if (!data) return <ArenaLoading />;
  const episode = data.episodes.find((e) => String(e.number) === param);
  const price = data.full_price;
  if (!episode || price === null)
    return (
      <ArenaMessage
        title={t("story.missingTitle")}
        body={t("story.missingBody")}
        action={
          <Link to="/fantasy-arena/play/story" className={bigButton}>
            {t("story.backToSeason")}
          </Link>
        }
      />
    );
  const owned = episode.full;
  const have = data.pro_left + data.credits;
  const short = mode === "full" && !owned && have < price;

  async function start(restart: boolean) {
    setBusy(true);
    try {
      const run = await arenaRpc<StoryRun>("fantasy_story_start", {
        p_episode: episode!.id,
        p_mode: mode,
        p_restart: restart,
      });
      void navigate({ to: "/fantasy-arena/play/story/run/$runId", params: { runId: run.id } });
    } catch (e) {
      toast.error(t(arenaErrorKey(e)));
      reload();
    } finally {
      setBusy(false);
    }
  }

  const option = (key: "free" | "full", cost: string, body: string) => (
    <button
      type="button"
      role="radio"
      aria-checked={mode === key}
      onClick={() => setMode(key)}
      className={cn(
        "w-full space-y-1 rounded-[22px] border-2 p-4 text-left transition-colors",
        mode === key ? "border-primary bg-[#143321]" : "border-border bg-card hover:bg-muted",
      )}
    >
      <span className="flex items-baseline justify-between gap-3">
        <span className="font-display text-[19px] font-extrabold tracking-tight">
          {t(`story.${key}.title`)}
        </span>
        <span className="whitespace-nowrap font-bold text-[var(--arena-gold)]">{cost}</span>
      </span>
      <span className="block text-[15px] leading-snug text-[#D5DDD7]">{body}</span>
    </button>
  );

  return (
    <div className="mx-auto max-w-[520px] space-y-5">
      <header className="flex items-center gap-2.5">
        <Link
          to="/fantasy-arena/play/story"
          aria-label={t("story.backToSeason")}
          className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-card hover:bg-muted"
        >
          <ArrowLeft className="size-5" aria-hidden />
        </Link>
        <p className="flex-1 font-display font-extrabold">
          {t("story.episode", { number: episode.number })}
        </p>
        <p className="rounded-full bg-card px-3.5 py-2 text-[13px] font-semibold tnum">
          {t("credits", { count: have })}
        </p>
      </header>
      <div className="space-y-1.5">
        <h1 className={cn(storyTitle, "text-[42px]")}>{episode.title}</h1>
        <p className="leading-relaxed text-[#D5DDD7]">{t("story.sameStory")}</p>
      </div>
      <div role="radiogroup" aria-label={t("story.howToPlay")} className="space-y-2.5">
        {option(
          "full",
          owned ? t("story.yours") : t("credits", { count: price }),
          t("story.full.body"),
        )}
        {option("free", t("credits", { count: 0 }), t("story.free.body"))}
      </div>
      {short ? (
        <div role="status" className="space-y-3 rounded-[20px] bg-card p-4">
          <p className="text-[15px]">{t("story.short", { price, have })}</p>
          <Link to="/wallet" className={cn(quietButton, "w-full")}>
            {t("getCredits")}
          </Link>
        </div>
      ) : (
        <div className="space-y-2.5">
          <button
            type="button"
            disabled={busy}
            className={cn(bigButton, "!w-full")}
            onClick={() => void start(false)}
          >
            {episode.run
              ? t("story.carryOnButton")
              : mode === "free"
                ? t("story.free.button")
                : owned
                  ? t("story.full.ownedButton")
                  : t("story.full.button", { count: price })}
          </button>
          {mode === "full" && !owned && (
            <p className="text-center text-sm leading-relaxed text-muted-foreground">
              {t("story.full.once")}
              {data.pro_left > 0 && ` ${t("proFirst")}`}
            </p>
          )}
          {episode.run && (
            <button
              type="button"
              disabled={busy}
              className={cn(quietButton, "w-full")}
              onClick={() => void start(true)}
            >
              {t("story.startAgain")}
            </button>
          )}
        </div>
      )}
      <p className="text-center text-sm leading-relaxed text-muted-foreground">
        {t("story.nothingToWin")}
      </p>
    </div>
  );
}
