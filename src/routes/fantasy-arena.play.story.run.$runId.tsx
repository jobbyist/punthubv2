import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import {
  ArenaFailed,
  ArenaLoading,
  bigButton,
  quietButton,
} from "@/components/fantasy-arena/arena-parts";
import { StoryPlayer, type StoryAward } from "@/components/fantasy-arena/story/story-player";
import { usePilotAccess } from "@/lib/arena-story/data";
import type { Choices, StoryRun } from "@/lib/arena-story/engine";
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

  const share = async (us: number, them: number) => {
    const text = t("story.shareText", { us, them, number: data.run.number });
    const url = "https://puntr.co.za/fantasy-arena";
    try {
      if (navigator.share) await navigator.share({ text, url });
      else {
        await navigator.clipboard.writeText(`${text} ${url}`);
        toast.success(t("story.copied"));
      }
    } catch {
      /* closed the share sheet */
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
      endActions={({ us, them }) => (
        <>
          {pilot.faceoff && (
            <Link to="/fantasy-arena/play/face-off" className={cn(bigButton, "!w-full")}>
              {t("story.challenge")}
            </Link>
          )}
          <button
            type="button"
            className={cn(bigButton, quietButton, "min-h-[50px] w-full text-base")}
            onClick={() => void share(us, them)}
          >
            {t("story.share")}
          </button>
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
