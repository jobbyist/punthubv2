import { CalendarClock, ImageDown, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { Skeleton } from "@/components/ui/skeleton";
import type { PuntAiMatch } from "@/lib/punt-ai-events";
import { wrapLines } from "@/lib/punt-ai-extras";

export function ResearchSkeleton() {
  return (
    <div
      className="rounded-2xl ml-9 space-y-2 border border-border bg-background p-4"
      aria-hidden="true"
    >
      <Skeleton className="h-3 w-1/3" />
      <Skeleton className="h-3 w-full" />
      <Skeleton className="h-3 w-5/6" />
      <Skeleton className="h-3 w-2/3" />
    </div>
  );
}

export function RetryButton({ onRetry, disabled }: { onRetry: () => void; disabled: boolean }) {
  const { t } = useTranslation("punt-ai");
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onRetry}
      className="mt-3 flex items-center gap-2 border border-primary px-3 py-2 text-xs font-bold hover:bg-primary hover:text-primary-foreground disabled:opacity-50"
    >
      <RotateCcw className="size-3.5" aria-hidden="true" />
      {t("again")}
    </button>
  );
}

export function MatchThreads({
  matches,
  onOpen,
}: {
  matches: PuntAiMatch[];
  onOpen: (match: PuntAiMatch) => void;
}) {
  const { t } = useTranslation("punt-ai");
  if (!matches.length) return null;
  return (
    <nav aria-label={t("threads")} className="flex gap-2 overflow-x-auto pb-1">
      {matches.map((match) => (
        <button
          key={match.id}
          type="button"
          onClick={() => onOpen(match)}
          className="rounded-2xl flex shrink-0 items-center gap-2 border border-border bg-background px-3 py-2 text-xs font-semibold hover:border-primary"
        >
          <CalendarClock className="size-3.5 text-primary" aria-hidden="true" />
          {match.home} vs {match.away}
        </button>
      ))}
    </nav>
  );
}

const WALKTHROUGH_KEY = "puntr:punt-ai:walkthrough";

/** Three lines shown once, after the data notice is accepted. */
export function Walkthrough() {
  const { t } = useTranslation("punt-ai");
  const [show, setShow] = useState(false);
  useEffect(() => {
    try {
      setShow(!window.localStorage.getItem(WALKTHROUGH_KEY));
    } catch {
      setShow(false);
    }
  }, []);
  if (!show) return null;
  return (
    <section className="rounded-2xl border-2 border-ink bg-background p-4 text-sm">
      <h3 className="font-display font-extrabold">{t("walkthrough.title")}</h3>
      <ol className="mt-2 list-decimal space-y-1 pl-5 leading-relaxed">
        <li>{t("walkthrough.ask")}</li>
        <li>{t("walkthrough.check")}</li>
        <li>{t("walkthrough.decide")}</li>
      </ol>
      <button
        type="button"
        onClick={() => {
          setShow(false);
          try {
            window.localStorage.setItem(WALKTHROUGH_KEY, "1");
          } catch {
            // Storage can be blocked; it then shows again next time.
          }
        }}
        className="rounded-2xl mt-3 bg-primary px-4 py-2 text-xs font-bold text-primary-foreground"
      >
        {t("walkthrough.done")}
      </button>
    </section>
  );
}

/** Draws an answer as a 1080×1350 image. The member's name and question are never included. */
async function drawCard(answer: string, sources: string[], footer: string, heading: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const c = canvas.getContext("2d");
  if (!c) return null;
  await document.fonts?.ready;
  const token = (name: string, fallback: string) =>
    getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
  const green = token("--primary", "#16A34A");
  c.fillStyle = "#0D0D0D";
  c.fillRect(0, 0, 1080, 1350);
  c.fillStyle = green;
  c.fillRect(0, 0, 1080, 16);
  c.fillStyle = "#FFFFFF";
  c.font = "800 56px Montserrat, sans-serif";
  c.fillText(heading, 72, 128);
  c.font = "400 34px Inter, sans-serif";
  wrapLines(answer, (line) => c.measureText(line).width <= 936, 18).forEach((line, i) =>
    c.fillText(line, 72, 220 + i * 50),
  );
  c.fillStyle = green;
  c.font = "700 28px Inter, sans-serif";
  wrapLines(sources.join(" · "), (line) => c.measureText(line).width <= 936, 3).forEach((line, i) =>
    c.fillText(line, 72, 1150 + i * 38),
  );
  const logo = new Image();
  logo.src = "/brand/puntr-wordmark-dark.png";
  // The card is still shared if the logo cannot load.
  await logo.decode().then(
    () => c.drawImage(logo, 72, 1250, 220, 220 * (logo.height / logo.width)),
    () => undefined,
  );
  c.fillStyle = "#FFFFFF";
  c.font = "400 22px Inter, sans-serif";
  wrapLines(footer, (line) => c.measureText(line).width <= 668, 3).forEach((line, i) =>
    c.fillText(line, 340, 1264 + i * 30),
  );
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
}

export function ShareCardButton({ answer, sources }: { answer: string; sources: string[] }) {
  const { t } = useTranslation("punt-ai");
  const share = async () => {
    const blob = await drawCard(answer, sources, t("card.footer"), "PUNT AI");
    if (!blob) return;
    const file = new File([blob], "punt-ai-answer.png", { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] }).catch(() => undefined);
      return;
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = file.name;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
  };
  return (
    <button
      type="button"
      onClick={() => void share()}
      aria-label={t("card.share")}
      title={t("card.share")}
      className="grid size-8 place-items-center border border-border text-muted-foreground hover:text-foreground"
    >
      <ImageDown className="size-3.5" />
    </button>
  );
}
