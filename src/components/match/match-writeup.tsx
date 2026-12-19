import { openTopUp } from "@/lib/topup";
import { FileText, Lock } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { PuntAiSources } from "@/components/punt-ai-sources";
import { PuntAiText } from "@/components/punt-ai-text";
import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import { usePuntAiAvailable } from "@/hooks/use-punt-ai-available";
import { formatDate, formatTime } from "@/lib/format";
import { PUNT_AI_LIVE_CREDIT_COST } from "@/lib/punt-ai.logic";
import { matchWriteup, type MatchWriteupResult } from "@/lib/punt-ai.functions";

type Ready = Extract<MatchWriteupResult, { ok: true }>;

/** The paid, researched write-up for one match. Hidden when there is nothing to offer this visitor. */
export function MatchWriteupCard({ fixtureId }: { fixtureId: string }) {
  const { t, i18n } = useTranslation("punt-ai");
  const { isSignedIn } = useSession();
  const available = usePuntAiAvailable();
  const language = i18n.language.startsWith("af") ? ("af" as const) : ("en" as const);
  const [data, setData] = useState<Ready | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const load = (unlock: boolean) => matchWriteup({ data: { fixtureId, language, unlock } });

  useEffect(() => {
    setData(null);
    setProblem(null);
    if (!isSignedIn || !available) return;
    let live = true;
    void matchWriteup({ data: { fixtureId, language, unlock: false } })
      .then(async (r) => {
        if (!live || !r.ok) return;
        setData(r);
        // Already unlocked: open it, refreshing a day-old write-up before kick-off at no charge.
        if (r.unlocked) {
          const fresh = await matchWriteup({ data: { fixtureId, language, unlock: true } });
          if (live && fresh.ok) setData(fresh);
        }
      })
      .catch((e: unknown) => console.error("write-up status failed", e));
    return () => {
      live = false;
    };
  }, [fixtureId, language, isSignedIn, available]);

  if (!available || !isSignedIn || !data) return null;

  const unlockNow = async () => {
    setBusy(true);
    setProblem(null);
    try {
      const result = await load(true);
      if (result.ok) setData(result);
      else setProblem(t(`writeup.error.${result.code}`));
    } catch {
      setProblem(t("writeup.error.unavailable"));
    }
    setBusy(false);
  };

  const short = data.plan === "credits" && data.balance < data.cost;

  return (
    <section className="border-2 border-ink">
      <h2 className="flex items-center gap-2 rounded-t-lg border-b-4 border-primary bg-ink p-3 text-sm text-ink-foreground">
        <FileText className="size-4 text-primary" aria-hidden="true" />
        {t("writeup.title")}
      </h2>
      <div className="space-y-3 p-4 text-sm">
        {data.writeup ? (
          <>
            <p className="tnum text-xs text-muted-foreground">
              {t("writeup.researched", {
                date: `${formatDate(data.writeup.researchedAt)} ${formatTime(data.writeup.researchedAt)}`,
              })}
            </p>
            <PuntAiText text={data.writeup.answer} limit={Number.MAX_SAFE_INTEGER} />
            <PuntAiSources sources={data.writeup.sources} numbered />
            <p className="text-[11px] text-muted-foreground">{t("writeup.note")}</p>
          </>
        ) : (
          <>
            <p className="text-muted-foreground">{t("writeup.lead")}</p>
            <p className="tnum text-xs">
              {data.plan === "pro"
                ? t("writeup.pro", { cost: PUNT_AI_LIVE_CREDIT_COST })
                : t("writeup.cost", { cost: data.cost, balance: data.balance })}
            </p>
            {short ? (
              <Button
                className="w-full"
                onClick={() => openTopUp({ placement: "writeup", need: data.cost - data.balance })}
              >
                {t("action.topUp")}
              </Button>
            ) : (
              <Button className="w-full" disabled={busy} onClick={() => void unlockNow()}>
                <Lock className="size-4" aria-hidden="true" />
                {t(busy ? "writeup.working" : "writeup.unlock")}
              </Button>
            )}
          </>
        )}
        {problem && (
          <p role="alert" className="text-sm font-semibold text-destructive">
            {problem}
          </p>
        )}
        <p className="text-[11px] text-muted-foreground">{t("writeup.safety")}</p>
      </div>
    </section>
  );
}
