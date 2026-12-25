import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { PuntAiMark } from "@/components/punt-ai-logo";
import { PuntAiSources } from "@/components/punt-ai-sources";
import { PuntAiText } from "@/components/punt-ai-text";
import { RgNotice } from "@/components/rg-notice";
import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import { usePuntAiAvailable } from "@/hooks/use-punt-ai-available";
import { previewExcerpt, previewOutcome, type DUEL_PREVIEW_ERRORS } from "@/lib/duel-preview";
import { formatDate, formatTime } from "@/lib/format";
import { matchWriteup, type MatchWriteupResult } from "@/lib/punt-ai.functions";
import { PUNT_AI_LIVE_CREDIT_COST } from "@/lib/punt-ai.logic";
import { openTopUp } from "@/lib/topup";

type Ready = Extract<MatchWriteupResult, { ok: true }>;

/**
 * A short PUNT AI preview of the fixture, shown where a member creates or accepts a duel. It is the shared match
 * write-up, so it costs the same, comes out of the same allowance and is kept once opened. Football only: the
 * server refuses any other sport, and then the preview simply is not shown. Nothing is stored or sent but the
 * fixture id, and no chat is created.
 */
export function DuelPreview({
  fixtureId,
  onLeave,
}: {
  fixtureId: string;
  /** Closes the dialog the preview sits in before the top-up sheet opens. */
  onLeave?: () => void;
}) {
  const { t, i18n } = useTranslation("duels");
  const { t: ta } = useTranslation("punt-ai");
  const { isSignedIn } = useSession();
  const available = usePuntAiAvailable();
  const language = i18n.language.startsWith("af") ? ("af" as const) : ("en" as const);
  const [data, setData] = useState<Ready | null>(null);
  const [hidden, setHidden] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<(typeof DUEL_PREVIEW_ERRORS)[number] | null>(null);

  // The match on screen now: an answer for one the member has already moved on from is dropped.
  const current = useRef(fixtureId);
  current.current = fixtureId;

  useEffect(() => {
    setData(null);
    setHidden(false);
    setExpanded(false);
    setBusy(false);
    setProblem(null);
    if (!isSignedIn || !available || !fixtureId) return;
    let live = true;
    const read = async () => {
      const first = await matchWriteup({ data: { fixtureId, language, unlock: false } }).catch(
        (e: unknown) => {
          console.error("duel preview status failed", e);
          return null;
        },
      );
      if (!live) return;
      if (!first?.ok) {
        setHidden(true);
        return;
      }
      setData(first);
      // Already open for this member: a day-old write-up is refreshed before kick-off at no charge. One that has not
      // been written yet waits for a tap, so moving through the match list never starts research.
      if (!first.unlocked || !first.writeup) return;
      const fresh = await matchWriteup({ data: { fixtureId, language, unlock: true } }).catch(
        () => null,
      );
      if (live && fresh?.ok) setData(fresh);
    };
    void read();
    return () => {
      live = false;
    };
  }, [fixtureId, language, isSignedIn, available]);

  if (!isSignedIn || !available || hidden) return null;
  if (!data)
    return (
      <div
        className="h-16 rounded-2xl bg-muted motion-safe:animate-pulse"
        role="status"
        aria-label={t("preview.loading")}
      />
    );

  const topUp = () => {
    onLeave?.();
    const need = Math.max(0, data.cost - data.balance) || undefined;
    window.setTimeout(() => openTopUp({ placement: "duel_preview", use: "writeup", need }), 200);
  };

  const open = async () => {
    setBusy(true);
    setProblem(null);
    const result = await matchWriteup({ data: { fixtureId, language, unlock: true } }).catch(
      () => null,
    );
    if (current.current !== fixtureId) return;
    setBusy(false);
    if (result?.ok) {
      setData(result);
      return;
    }
    const outcome = previewOutcome(result ? result.code : "unavailable");
    if (outcome === "hide") setHidden(true);
    else if (outcome === "topUp") topUp();
    else setProblem(outcome);
  };

  const { writeup } = data;
  const excerpt = writeup ? previewExcerpt(writeup.answer) : null;
  const whole = expanded || !excerpt?.cut;

  return (
    <section
      aria-labelledby="duel-preview-title"
      className="space-y-3 rounded-2xl bg-surface p-4 text-sm motion-safe:animate-in motion-safe:fade-in"
    >
      <h3 id="duel-preview-title" className="flex items-center gap-2 text-base font-extrabold">
        <PuntAiMark className="size-6 shrink-0" />
        {t("preview.title")}
      </h3>

      {writeup && excerpt ? (
        <>
          <PuntAiText
            text={whole ? writeup.answer : excerpt.text}
            limit={Number.MAX_SAFE_INTEGER}
          />
          {excerpt.cut && (
            <Button
              variant="outline"
              className="w-full"
              aria-expanded={expanded}
              onClick={() => setExpanded((v) => !v)}
            >
              {t(expanded ? "preview.less" : "preview.more")}
            </Button>
          )}
          {whole && <PuntAiSources sources={writeup.sources} numbered />}
          <p className="text-xs leading-relaxed text-muted-foreground tnum">
            {t("preview.researched", {
              date: `${formatDate(writeup.researchedAt)} ${formatTime(writeup.researchedAt)}`,
            })}{" "}
            {t("preview.note")}
          </p>
        </>
      ) : (
        <>
          <p className="leading-relaxed text-muted-foreground">{t("preview.lead")}</p>
          <Button
            className="w-full"
            disabled={busy}
            onClick={() => (!data.unlocked && data.plan === "none" ? topUp() : void open())}
          >
            {busy
              ? ta("writeup.working")
              : data.unlocked || !data.cost
                ? t("preview.openFree")
                : t("preview.open", { count: data.cost })}
          </Button>
          <p className="text-xs text-muted-foreground tnum" aria-live="polite">
            {data.unlocked
              ? t("preview.free")
              : data.plan === "pro"
                ? ta("writeup.pro", {
                    cost: data.cost || PUNT_AI_LIVE_CREDIT_COST,
                    left: data.left,
                  })
                : ta("writeup.cost", { cost: data.cost, balance: data.balance })}
          </p>
        </>
      )}

      {problem && (
        <p role="alert" className="text-sm font-semibold text-destructive">
          {ta(`writeup.error.${problem}`)}
        </p>
      )}
      <RgNotice variant="compact" />
    </section>
  );
}
