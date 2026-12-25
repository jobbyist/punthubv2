import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import {
  ArenaFailed,
  ArenaLoading,
  bigButton,
  quietButton,
} from "@/components/fantasy-arena/arena-parts";
import { StoryPlayer, type StoryAward } from "@/components/fantasy-arena/story/story-player";
import { HELPLINE_DISPLAY } from "@/components/rg-notice";
import { usePilotAccess } from "@/lib/arena-story/data";
import { resultOf, type Choices, type StoryRun } from "@/lib/arena-story/engine";
import { drawRecap } from "@/lib/arena-story/recap";
import { getStoryMedia } from "@/lib/arena-story/story.functions";
import { arenaRpc } from "@/lib/fantasy-access";
import { useArena } from "@/lib/fantasy-arena";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/fantasy-arena/play/story/run/$runId")({
  component: RunPage,
});

function RunPage() {
  const { t } = useTranslation("fantasy-arena");
  const { runId } = Route.useParams();
  const navigate = useNavigate();
  const pilot = usePilotAccess();
  const [sharing, setSharing] = useState(false);
  const { data, failed, reload } = useArena(async () => {
    const [run, urls] = await Promise.all([
      arenaRpc<StoryRun>("fantasy_story_run", { p_run: runId }),
      getStoryMedia({ data: { run: runId } }).catch(() => ({}) as Record<string, string>),
    ]);
    return { run, urls };
  }, `story-run-${runId}`);
  const save = useCallback(
    (scene: string, choices: Choices) =>
      arenaRpc<void>("fantasy_story_save", { p_run: runId, p_scene: scene, p_choices: choices }),
    [runId],
  );
  const finish = useCallback(
    (choices: Choices, us: number, them: number) =>
      arenaRpc<StoryAward>("fantasy_story_finish", {
        p_run: runId,
        p_choices: choices,
        p_us: us,
        p_them: them,
      }),
    [runId],
  );
  if (failed) return <ArenaFailed onRetry={reload} />;
  if (!data) return <ArenaLoading />;

  const share = async (run: StoryRun) => {
    setSharing(true);
    const score = resultOf(run, run.choices);
    const url = "https://puntr.co.za/fantasy-arena";
    const text = `${t("story.shareText", { us: score?.us, them: score?.them, number: run.number })} ${url}`;
    try {
      const picture = await drawRecap(run, {
        brand: "Fantasy Arena",
        episode: t("story.comic.footer", { title: run.title, number: run.number }),
        leftOut: t("story.recapLeftOut", { name: run.pack.cast[run.choices.out ?? ""]?.name }),
        kinds: {
          brave: t("story.kind.brave"),
          steady: t("story.kind.steady"),
          trust: t("story.kind.trust"),
        },
        link: "puntr.co.za/fantasy-arena",
        legal: t("story.comic.legal", { phone: HELPLINE_DISPLAY }),
      });
      const name = `puntr-fantasy-arena-episode-${run.number}.png`;
      const file = new File([picture], name, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], text });
      else {
        const link = URL.createObjectURL(picture);
        const a = document.createElement("a");
        a.href = link;
        a.download = name;
        a.click();
        window.setTimeout(() => URL.revokeObjectURL(link), 10_000);
      }
    } catch (e) {
      // Closing the share sheet is not an error.
      if (!(e instanceof DOMException && e.name === "AbortError")) toast.error(t("errors.other"));
    } finally {
      setSharing(false);
    }
  };
  return (
    <StoryPlayer
      key={runId}
      run={data.run}
      urls={data.urls}
      onSave={save}
      onFinish={finish}
      onClose={() => void navigate({ to: "/fantasy-arena/play/story" })}
      endActions={(run) => (
        <>
          {pilot.faceoff && (
            <Link to="/fantasy-arena/play/face-off" className={cn(bigButton, "!w-full")}>
              {t("story.challenge")}
            </Link>
          )}
          <button
            type="button"
            className={cn(bigButton, quietButton, "min-h-[50px] w-full text-base")}
            disabled={sharing}
            onClick={() => void share(run)}
          >
            {t(sharing ? "story.shareWait" : "story.share")}
          </button>
          {run.mode === "full" && run.pack.comic && (
            <Link
              to="/fantasy-arena/play/story/comic/$runId"
              params={{ runId: run.id }}
              className={cn(quietButton, "min-h-[50px] w-full text-base")}
            >
              {t("story.comic.read")}
            </Link>
          )}
          <Link
            to="/fantasy-arena/play/story"
            className={cn(quietButton, "min-h-[50px] w-full text-base")}
          >
            {t("story.backToSeason")}
          </Link>
        </>
      )}
    />
  );
}
