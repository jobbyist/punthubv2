import { createFileRoute, Link } from "@tanstack/react-router";
import { Trophy } from "lucide-react";
import { useContext, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import {
  ArenaFailed,
  ArenaLoading,
  ArenaMessage,
  bigButton,
  LiveTag,
  panel,
  quietButton,
  StaleNote,
  useWhen,
} from "@/components/fantasy-arena/arena-parts";
import { OpenContests } from "@/components/fantasy-arena/arena-sport";
import { arenaRpc } from "@/lib/fantasy-access";
import {
  arenaErrorKey,
  readArena,
  useArena,
  type CupSide,
  type CupState,
  type CupTie,
} from "@/lib/fantasy-arena";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/fantasy-arena/play/cup")({
  validateSearch: (search: Record<string, unknown>): { id?: string } =>
    typeof search["id"] === "string" && /^[0-9a-f-]{36}$/i.test(search["id"])
      ? { id: search["id"] }
      : {},
  component: CupPage,
});

const STAGES = [1, 2, 3] as const;

/** Often while a round is on, then again when the next one is due. */
function refresh(s: CupState): number | null {
  if (!s.cup || s.cup.status === "final") return null;
  const stages = s.cup.stages ?? [];
  if (stages.some((x) => x.minute !== null && x.status !== "final")) return 6_000;
  const next = stages.find((x) => x.status === "open");
  if (!next) return 6_000;
  const wait = new Date(next.locks_at).getTime() - new Date(s.now).getTime();
  return Math.min(Math.max(wait + 1_500, 3_000), 10 * 60_000);
}

function CupPage() {
  const { t } = useTranslation("fantasy-arena");
  const when = useWhen();
  const sideName = useSideName();
  const { id } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [busy, setBusy] = useState(false);
  const open = useContext(OpenContests).cups;
  const { data, failed, stale, reload } = useArena(
    () => readArena<CupState>("fantasy_cup", { p_cup: id ?? null }),
    `cup-${id ?? "latest"}`,
    refresh,
  );
  if (failed) return <ArenaFailed onRetry={reload} />;
  if (!data) return <ArenaLoading />;
  const { cup } = data;

  async function join() {
    setBusy(true);
    try {
      const joined = await arenaRpc<string>("fantasy_join_cup");
      toast.success(t("cup.joined"));
      await navigate({ search: { id: joined } });
      reload();
    } catch (e) {
      toast.error(t(arenaErrorKey(e)));
      if ((e as { message?: string }).message === "no_squad")
        void navigate({ to: "/fantasy-arena/play/squad" });
    } finally {
      setBusy(false);
    }
  }
  const joinButton = open ? (
    <button type="button" className={bigButton} disabled={busy} onClick={() => void join()}>
      {t("cup.join")}
    </button>
  ) : (
    <p className="text-[15px] font-semibold text-muted-foreground">{t("contestOff")}</p>
  );
  if (!cup)
    return (
      <ArenaMessage
        title={t("cup.emptyTitle")}
        body={t("cup.emptyBody", { when: when(data.next_at) })}
        action={joinButton}
      />
    );

  const final = cup.ties.find((x) => x.stage === 3);
  const champion = final?.winner ? final[final.winner] : null;
  const live = cup.stages?.find((x) => x.minute !== null && x.status !== "final");

  return (
    <div className="space-y-5">
      {stale && <StaleNote />}
      <header
        className={cn(
          panel,
          "flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left",
        )}
      >
        <img
          src="/fantasy/cup-kasi-knockout.webp"
          alt=""
          width={460}
          height={380}
          className="h-auto w-[190px]"
        />
        <div className="space-y-2">
          {live ? (
            <LiveTag minute={live.minute ?? 0} />
          ) : (
            <p className="text-sm text-muted-foreground">
              {t(`cup.status.${cup.status}`, { when: when(cup.starts_at) })}
            </p>
          )}
          <h1 className="font-display text-[28px] font-black tracking-[-0.03em]">
            {t("cup.title", { number: cup.number })}
          </h1>
          <p className="max-w-md text-[15px] text-muted-foreground">{t("cup.rules")}</p>
          {cup.status === "open" && !cup.entered && joinButton}
          {cup.status === "open" && cup.entered && (
            <Link to="/fantasy-arena/play/squad" className={quietButton}>
              {t("home.change")}
            </Link>
          )}
        </div>
      </header>

      {champion && (
        <p className="arena-in flex items-center justify-center gap-3 rounded-3xl bg-[var(--arena-gold)] p-5 text-center font-display text-xl font-black text-black">
          <Trophy className="size-6 shrink-0" aria-hidden />
          {t(champion.me ? "cup.youWon" : "cup.won", { name: sideName(champion) })}
        </p>
      )}

      {cup.status === "open" ? (
        <section className={cn(panel, "space-y-3")}>
          <h2 className="font-display text-xl font-extrabold">
            {t("cup.places", { count: cup.entries })}
          </h2>
          <ul className="flex flex-wrap gap-2">
            {(cup.names ?? []).map((name, i) => (
              <li key={i} className="rounded-full bg-muted px-4 py-2 text-sm font-semibold">
                {t("home.five", { name })}
              </li>
            ))}
          </ul>
          <p className="text-[15px] text-muted-foreground">{t("cup.fill")}</p>
        </section>
      ) : cup.ties.length === 0 ? (
        <ArenaMessage title={t("cup.offTitle")} body={t("cup.offBody")} action={joinButton} />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {STAGES.map((stage) => {
            const info = cup.stages?.find((x) => x.stage === stage);
            const ties = cup.ties.filter((x) => x.stage === stage);
            return (
              <section
                key={stage}
                aria-labelledby={`cup-stage-${stage}`}
                className="flex flex-col gap-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 id={`cup-stage-${stage}`} className="font-display text-lg font-extrabold">
                    {t(`cup.stage.${stage}`)}
                  </h2>
                  {info && info.minute !== null ? (
                    <Link
                      to="/fantasy-arena/play/round/$roundId"
                      params={{ roundId: info.round_id }}
                      className="inline-flex min-h-11 items-center text-sm font-bold text-primary"
                    >
                      {t("cup.matches")}
                    </Link>
                  ) : (
                    info && (
                      <span className="text-sm text-muted-foreground">{when(info.locks_at)}</span>
                    )
                  )}
                </div>
                <ul className="flex flex-1 flex-col justify-around gap-3">
                  {ties.length > 0
                    ? ties.map((tie) => <Tie key={tie.slot} tie={tie} />)
                    : Array.from({ length: 8 / 2 ** stage }, (_, i) => (
                        <li
                          key={i}
                          className="rounded-3xl border-2 border-dashed border-border p-5 text-center text-sm text-muted-foreground"
                        >
                          {t("cup.waiting")}
                        </li>
                      ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}

      {cup.status === "final" && cup.ties.length > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-4 text-center">
          <p className="text-[15px] text-muted-foreground">
            {t("cup.nextOne", { when: when(data.next_at) })}
          </p>
          {joinButton}
        </div>
      )}
    </div>
  );
}

function useSideName() {
  const { t } = useTranslation("fantasy-arena");
  return (s: CupSide) => t(s.house ? "round.houseFive" : "home.five", { name: s.name });
}

function Tie({ tie }: { tie: CupTie }) {
  const { t } = useTranslation("fantasy-arena");
  const sideName = useSideName();
  return (
    <li
      className={cn(
        "arena-in overflow-hidden rounded-3xl bg-card",
        (tie.a.me || tie.b.me) && "ring-2 ring-primary",
      )}
    >
      {(["a", "b"] as const).map((k) => {
        const s = tie[k];
        const out = tie.winner !== null && tie.winner !== k;
        return (
          <div
            key={k}
            className={cn(
              "flex min-h-14 items-center gap-3 px-4 py-2",
              k === "b" && "border-t border-border",
              out && "opacity-55",
            )}
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-semibold">{sideName(s)}</span>
              {(s.me || s.house) && (
                <span
                  className={cn(
                    "block text-xs",
                    s.me ? "font-bold text-primary" : "text-muted-foreground",
                  )}
                >
                  {t(s.me ? "round.you" : "round.house")}
                </span>
              )}
            </span>
            {tie.winner === k && (
              <span className="text-xs font-bold text-primary">
                {t(tie.stage === 3 ? "cup.winner" : "cup.through")}
              </span>
            )}
            <span className="font-display text-xl font-black tnum">{s.points ?? "-"}</span>
          </div>
        );
      })}
    </li>
  );
}
