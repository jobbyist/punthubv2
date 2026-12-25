import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import { PuntAiMark } from "@/components/punt-ai-logo";
import { PuntAiSources } from "@/components/punt-ai-sources";
import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import { usePuntAiAvailable } from "@/hooks/use-punt-ai-available";
import { formatDate } from "@/lib/format";
import type { FinishedRow } from "@/lib/match/form";
import { tally, type PastMeeting } from "@/lib/past-meetings";
import { pastMeetings, type PastMeetingsResult } from "@/lib/past-meetings.functions";
import { openTopUp } from "@/lib/topup";

type Ready = Extract<PastMeetingsResult, { ok: true }>;

/**
 * Head to head. Puntr's own results come first and are always free. With none on record, PUNT AI can look the
 * meetings up: priced before the tap, and charged only when two sources agree on at least one score.
 */
export function PastMeetingsCard({
  fixture,
  recorded,
  onLeave,
}: {
  fixture: { id: string; home: string; away: string; sport: string };
  /** Meetings Puntr recorded itself, newest first. */
  recorded: FinishedRow[];
  onLeave?: () => void;
}) {
  const { t } = useTranslation("matchcard");
  const { isSignedIn } = useSession();
  const available = usePuntAiAvailable();
  const [data, setData] = useState<Ready | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const offer = recorded.length === 0 && available && fixture.sport === "soccer";

  useEffect(() => {
    setData(null);
    setProblem(null);
    if (!offer || !isSignedIn) return;
    let live = true;
    void pastMeetings({ data: { fixtureId: fixture.id, find: false } })
      .then((r) => live && r.ok && setData(r))
      .catch((e: unknown) => console.error("past meetings status failed", e));
    return () => {
      live = false;
    };
  }, [fixture.id, offer, isSignedIn]);

  const topUp = (need?: number) => {
    onLeave?.();
    window.setTimeout(() => openTopUp({ placement: "past_meetings", use: "meetings", need }), 200);
  };

  const find = async () => {
    setBusy(true);
    setProblem(null);
    try {
      const r = await pastMeetings({ data: { fixtureId: fixture.id, find: true } });
      if (r.ok) setData(r);
      else if (r.code === "insufficient_credits" || r.code === "fair_use_reached") topUp();
      else setProblem(t(`meetings.error.${r.code}`));
    } catch {
      setProblem(t("meetings.error.unavailable"));
    }
    setBusy(false);
  };

  if (busy)
    return (
      <section aria-live="polite" className="rounded-2xl bg-card p-5">
        <h3 className="text-lg font-extrabold">{t("meetings.busy")}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{t("meetings.rule")}</p>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-muted">
          <div className="h-full w-1/3 animate-pulse rounded-full bg-primary motion-safe:w-2/3" />
        </div>
      </section>
    );

  const found = data?.found?.meetings ?? [];
  const list: PastMeeting[] = recorded.length
    ? recorded.map((r) => ({
        date: r.kickoff_at,
        home: r.home,
        away: r.away,
        homeScore: r.home_score as number,
        awayScore: r.away_score as number,
        competition: r.competition,
      }))
    : found;

  if (list.length) {
    const w = tally(list, fixture.home);
    const lead =
      list.length < 3 ? "few" : w.home > w.away ? "home" : w.away > w.home ? "away" : "level";
    return (
      <section className="puntr-rise rounded-2xl bg-card p-5">
        <h3 className="text-lg font-extrabold">
          {t(`meetings.lead.${lead}`, { home: fixture.home, away: fixture.away })}
        </h3>
        <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
          {(["home", "draw", "away"] as const).map((side) => (
            <div
              key={side}
              className="flex flex-col-reverse justify-end rounded-2xl bg-muted px-1 py-3"
            >
              <dt className="text-[13px] leading-snug text-muted-foreground">
                {side === "draw" ? t("meetings.drawn") : t("meetings.won", { team: fixture[side] })}
              </dt>
              <dd className="font-display text-2xl font-extrabold tnum">{w[side]}</dd>
            </div>
          ))}
        </dl>
        <ul className="mt-3 divide-y divide-border">
          {list.map((m) => (
            <li
              key={`${m.date}-${m.home}`}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2.5 text-sm"
            >
              <span className="min-w-0">
                <span className="block font-semibold">
                  {t("meetings.pair", { home: m.home, away: m.away })}
                </span>
                <span className="block text-[13px] text-muted-foreground tnum">
                  {formatDate(m.date)}
                </span>
              </span>
              <b className="font-display text-base font-extrabold tnum">
                {m.homeScore}-{m.awayScore}
              </b>
            </li>
          ))}
        </ul>
        {!recorded.length && data?.found && (
          <>
            <p className="mt-2 text-[13px] leading-snug text-muted-foreground">
              {t("meetings.foundBy", { date: formatDate(data.found.researchedAt) })}
            </p>
            <PuntAiSources sources={data.found.sources} numbered={false} />
          </>
        )}
      </section>
    );
  }

  return (
    <section className="rounded-2xl bg-card p-5">
      <h3 className="text-lg font-extrabold">{t("drawer.h2hTitle")}</h3>
      <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
        {t(data?.nothing ? "meetings.nothing" : "drawer.h2hNone")}
      </p>
      {offer && !data?.nothing && (!isSignedIn || data) && (
        <div className="stage mt-4 rounded-2xl p-5">
          <div className="flex items-start gap-3">
            <PuntAiMark className="size-10 shrink-0" />
            <div>
              <h4 className="font-display text-xl font-extrabold leading-tight">
                {t("meetings.offer")}
              </h4>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                {t("meetings.offerBody")}
              </p>
            </div>
          </div>
          {!isSignedIn ? (
            <Button asChild size="lg" className="mt-4 w-full">
              <Link to="/join" onClick={() => onLeave?.()}>
                {t("meetings.join")}
              </Link>
            </Button>
          ) : (
            data && (
              <>
                <Button
                  size="lg"
                  className="mt-4 w-full"
                  onClick={() =>
                    data.plan === "none" ? topUp(data.cost - data.balance) : void find()
                  }
                >
                  {t("meetings.find", { count: data.cost })}
                </Button>
                <p className="mt-3 text-center text-[13px] text-muted-foreground tnum">
                  {data.plan === "admin"
                    ? t("meetings.free")
                    : t("meetings.have", {
                        count: data.plan === "pro" ? data.left : data.balance,
                      })}
                </p>
              </>
            )
          )}
        </div>
      )}
      {problem && (
        <p role="alert" className="mt-3 text-sm font-semibold text-destructive">
          {problem}
        </p>
      )}
    </section>
  );
}
