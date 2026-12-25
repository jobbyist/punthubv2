import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { PuntAiMark } from "@/components/punt-ai-logo";
import { PuntAiSources } from "@/components/punt-ai-sources";
import { PuntAiText } from "@/components/punt-ai-text";
import { RgNotice } from "@/components/rg-notice";
import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import { usePuntAiAvailable } from "@/hooks/use-punt-ai-available";
import {
  DUEL_PREVIEW_ERRORS,
  DUEL_PREVIEW_HIDDEN,
  previewExcerpt,
} from "@/lib/duel-preview";
import { formatDate, formatTime } from "@/lib/format";
import { PUNT_AI_LIVE_CREDIT_COST } from "@/lib/punt-ai.logic";
import { matchWriteup, type MatchWriteupResult } from "@/lib/punt-ai.functions";
import { openTopUp } from "@/lib/topup";

type Ready = Extract<MatchWriteupResult, { ok: true }>;
type ErrorCode = (typeof DUEL_PREVIEW_ERRORS)[number];

/**
 * A short PUNT AI preview of the fixture, shown where a member creates or accepts a duel. It is the shared match
 * write-up, so it costs the same, comes out of the same allowance and is kept once opened. Football only: the
 * server refuses any other sport, and then the preview simply is not shown. Nothing is stored or sent but the
 * fixture id, and no chat is created.
 */
export function DuelPreview({ fixtureId }: { fixtureId: string }) {
  const { t, i18n } = useTranslation("duels");
  const { t: ta } = useTranslation("punt-ai");
  const { isSignedIn } = useSession();
  const available = usePuntAiAvailable();
  const language = i18n.language.startsWith("af") ? ("af" as const) : ("en" as const);
  const [data, setData] = useState<Ready | null>(null);
  const [asked, setAsked] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<ErrorCode | null>(null);

  useEffect(() => {
    setData(null);
    setAsked(false);
    setHidden(false);
    setExpanded(false);
    setProblem(null);
    if (!isSignedIn || !available || !fixtureId) return;
    let live = true;
    void matchWriteup({ data: { fixtureId, language, unlock: false } })
      .then((r) => {
        if (!live) return;
        if (r.ok) setData(r);
        else setHidden(true);
      })
      .catch((e: unknown) => {
        console.error("duel preview status failed", e);
        if (live) setHidden(true);
      })
      .finally(() => live && setAsked(true));
    return () => {
      live = false;
    };
  }, [fixtureId, language, isSignedIn, available]);

  if (!isSignedIn || !available || hidden) return null;
  if (!asked)
    return (
      <div
        className="h-16 rounded-xl bg-muted motion-safe:animate-pulse"
        role="status"
        aria-label={t("preview.loading")}
      />
    );
  if (!data) return null;

  const unlockNow = async () => {
    setBusy(true);
    setProblem(null);
    try {
      const result = await matchWriteup({ data: { fixtureId, language, unlock: true } });
      if (result.ok) setData(result);
      else if ((DUEL_PREVIEW_HIDDEN as readonly string[]).includes(result.code)) setHidden(true);
      else setProblem(result.code as ErrorCode);
    } catch {
      setProblem("unavailable");
    }
    setBusy(false);
  };

  const short = data.plan === "credits" && data.balance < data.cost;
  const writeup = data.writeup;
  const excerpt = writeup ? previewExcerpt(writeup.answer) : null;

  return (
    <section
      aria-label={t("preview.title")}
      className="card-surface space-y-3 p-4 text-sm motion-safe:animate-in motion-safe:fade-in"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-base font-extrabold">
          <PuntAiMark className="size-6" />
          {t("preview.title")}
        </h3>
        <span className="text-xs text-muted-foreground">{t("preview.footballOnly")}</span>
      </div>

      {writeup && excerpt ? (
        <>
          <p className="tnum text-xs text-muted-foreground">
            {t("preview.researched", {
              date: `${formatDate(writeup.researchedAt)} ${formatTime(writeup.researchedAt)}`,
            })}
          </p>
          <PuntAiText
            text={expanded ? writeup.answer : excerpt.text + (excerpt.cut ? "…" : "")}
            limit={Number.MAX_SAFE_INTEGER}
          />
          {expanded && <PuntAiSources sources={writeup.sources} numbered />}
          {excerpt.cut && (
            <Button
              variant="outline"
              className="min-h-11 w-full"
              aria-expanded={expanded}
              onClick={() => setExpanded((v) => !v)}
            >
              {t(expanded ? "preview.less" : "preview.more")}
            </Button>
          )}
          <p className="text-xs text-muted-foreground">{t("preview.note")}</p>
        </>
      ) : (
        <>
          <p className="text-muted-foreground">{t("preview.lead")}</p>
          <p className="tnum text-xs">
            {data.plan === "pro"
              ? ta("writeup.pro", { cost: PUNT_AI_LIVE_CREDIT_COST })
              : ta("writeup.cost", { cost: data.cost, balance: data.balance })}
          </p>
          {short ? (
            <Button
              className="min-h-11 w-full"
              onClick={() =>
                openTopUp({ placement: "duel-preview", need: data.cost - data.balance })
              }
            >
              {ta("action.topUp")}
            </Button>
          ) : (
            <Button className="min-h-11 w-full" disabled={busy} onClick={() => void unlockNow()}>
              {ta(busy ? "writeup.working" : "writeup.unlock")}
            </Button>
          )}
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
