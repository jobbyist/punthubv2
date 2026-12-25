import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ChevronLeft, ChevronRight, Download } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import {
  ArenaFailed,
  ArenaLoading,
  ArenaMessage,
  bigButton,
} from "@/components/fantasy-arena/arena-parts";
import { HELPLINE_DISPLAY } from "@/components/rg-notice";
import { comicPdf, drawComic, pageText } from "@/lib/arena-story/comic";
import type { StoryRun } from "@/lib/arena-story/engine";
import { getStoryMedia } from "@/lib/arena-story/story.functions";
import { arenaRpc } from "@/lib/fantasy-access";
import { useArena } from "@/lib/fantasy-arena";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/fantasy-arena/play/story/comic/$runId")({
  component: ComicPage,
});

function ComicPage() {
  const { t } = useTranslation("fantasy-arena");
  const { runId } = Route.useParams();
  const [at, setAt] = useState(0);
  const [saving, setSaving] = useState(false);
  const { data, failed, reload } = useArena(async () => {
    const run = await arenaRpc<StoryRun>("fantasy_story_run", { p_run: runId });
    const footer = t("story.comic.footer", { title: run.title, number: run.number });
    if (run.mode !== "full" || run.status !== "finished" || !run.pack.comic)
      return { run, footer, pages: [] as Blob[] };
    const pages = await drawComic(run, await getStoryMedia({ data: { run: runId } }), {
      brand: "Fantasy Arena",
      footer,
      legal: t("story.comic.legal", { phone: HELPLINE_DISPLAY }),
      invented: t("inventedPilot"),
    });
    return { run, footer, pages };
  }, `story-comic-${runId}`);
  const pages = data?.pages;
  const [urls, setUrls] = useState<string[]>([]);
  useEffect(() => {
    if (!pages) return;
    const made = pages.map((p) => URL.createObjectURL(p));
    setUrls(made);
    return () => made.forEach((u) => URL.revokeObjectURL(u));
  }, [pages]);
  if (failed) return <ArenaFailed onRetry={reload} />;
  if (!data) return <ArenaLoading />;
  const { run, footer } = data;
  if (!data.pages.length)
    return (
      <ArenaMessage
        title={t("story.comic.lockedTitle")}
        body={t("story.comic.lockedBody")}
        action={
          <Link to="/fantasy-arena/play/story" className={bigButton}>
            {t("story.backToSeason")}
          </Link>
        }
      />
    );
  if (!urls.length) return <ArenaLoading />;

  async function save() {
    setSaving(true);
    try {
      const url = URL.createObjectURL(await comicPdf(data!.pages, footer));
      const a = document.createElement("a");
      a.href = url;
      a.download = `puntr-fantasy-arena-episode-${run.number}.pdf`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (e) {
      console.error("comic pdf failed", e);
      toast.error(t("errors.other"));
    } finally {
      setSaving(false);
    }
  }
  const step =
    "grid size-12 place-items-center rounded-2xl bg-card hover:bg-muted disabled:opacity-40";
  return (
    <div className="mx-auto max-w-[520px] space-y-4">
      <header className="flex items-center gap-2.5">
        <Link
          to="/fantasy-arena/play/story"
          aria-label={t("story.backToSeason")}
          className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-card hover:bg-muted"
        >
          <ArrowLeft className="size-5" aria-hidden />
        </Link>
        <h1 className="flex-1 font-display font-extrabold">{t("story.comic.title")}</h1>
        <p className="rounded-full bg-card px-3.5 py-2 text-[13px] font-semibold tnum">
          {t("story.comic.page", { n: at + 1, total: urls.length })}
        </p>
      </header>
      <img
        key={at}
        src={urls[at]}
        alt={pageText(run, at)}
        width={794}
        height={1123}
        className="arena-in w-full rounded-xl"
      />
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          disabled={at === 0}
          aria-label={t("story.comic.previous")}
          className={step}
          onClick={() => setAt(at - 1)}
        >
          <ChevronLeft className="size-5" aria-hidden />
        </button>
        <button
          type="button"
          disabled={saving}
          className={cn(bigButton, "!w-full flex-1")}
          onClick={() => void save()}
        >
          <Download className="size-5" aria-hidden /> {t("story.comic.save")}
        </button>
        <button
          type="button"
          disabled={at === urls.length - 1}
          aria-label={t("story.comic.next")}
          className={step}
          onClick={() => setAt(at + 1)}
        >
          <ChevronRight className="size-5" aria-hidden />
        </button>
      </div>
      <p className="text-center text-sm text-muted-foreground">{t("story.comic.keep")}</p>
    </div>
  );
}
