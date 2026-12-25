import { createFileRoute, useBlocker, useNavigate } from "@tanstack/react-router";
import { Check, Plus, Shuffle, X } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import {
  ArenaFailed,
  ArenaLoading,
  bigButton,
  Crest,
  KEEPER_SPOT,
  panel,
  Pitch,
  PlayerFace,
  quietButton,
  toSpots,
  useWhen,
} from "@/components/fantasy-arena/arena-parts";
import { arenaRpc } from "@/lib/fantasy-access";
import {
  arenaErrorKey,
  fetchMarket,
  lookup,
  readArena,
  surname,
  useArena,
  type ArenaHome,
  type ArenaMarket,
  type ArenaPlayer,
} from "@/lib/fantasy-arena";
import {
  addProblem,
  ARENA_POSITIONS,
  SQUAD_BUDGET,
  squadProblem,
  type ArenaPosition,
} from "@/lib/fantasy-rules";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/fantasy-arena/play/squad")({ component: SquadPage });

function SquadPage() {
  const { data, failed, reload } = useArena(
    () => Promise.all([readArena<ArenaHome>("fantasy_home"), fetchMarket(true)]),
    "squad",
  );
  if (failed) return <ArenaFailed onRetry={reload} />;
  if (!data) return <ArenaLoading />;
  return <Builder home={data[0]} market={data[1]} />;
}

type Spots = (ArenaPlayer | null)[];
const inSquad = (spots: Spots) => spots.filter((p): p is ArenaPlayer => Boolean(p));

/** A fair starting point: random, but always a squad that can be saved. */
function surprise(all: ArenaPlayer[]): Spots {
  for (let attempt = 0; attempt < 500; attempt += 1) {
    const shuffled = [...all].sort(() => Math.random() - 0.5);
    const picked: ArenaPlayer[] = [];
    for (const p of shuffled) if (picked.length < 5 && !addProblem(picked, p)) picked.push(p);
    const cost = picked.reduce((s, p) => s + p.price, 0);
    if (picked.length === 5 && cost >= 90 && !squadProblem(picked, picked[0]!.slug))
      return [
        ...picked.filter((p) => p.position !== "GK"),
        picked.find((p) => p.position === "GK")!,
      ];
  }
  return [null, null, null, null, null];
}

function Builder({ home, market }: { home: ArenaHome; market: ArenaMarket }) {
  const { t } = useTranslation("fantasy-arena");
  const when = useWhen();
  const navigate = useNavigate();
  const look = useMemo(() => lookup(market), [market]);
  const [spots, setSpots] = useState<Spots>(() => toSpots(home.squad?.players ?? [], look));
  const [captain, setCaptain] = useState<string | null>(home.squad?.captain ?? null);
  const [position, setPosition] = useState<ArenaPosition | "all">("all");
  const [club, setClub] = useState("all");
  const [saving, setSaving] = useState(false);
  const saved = useRef({
    players: [...(home.squad?.players ?? [])].sort().join(),
    captain: home.squad?.captain ?? null,
  });
  const list = useRef<HTMLDivElement>(null);

  const squad = inSquad(spots);
  const spent = squad.reduce((sum, p) => sum + p.price, 0);
  const problem = squadProblem(squad, captain);
  const dirty =
    squad.length > 0 &&
    (squad
      .map((p) => p.slug)
      .sort()
      .join() !== saved.current.players ||
      captain !== saved.current.captain);
  useBlocker({
    shouldBlockFn: () => dirty && !saving && !window.confirm(t("builder.leave")),
    enableBeforeUnload: () => dirty && !saving,
  });

  function add(p: ArenaPlayer) {
    const spot =
      p.position === "GK" ? KEEPER_SPOT : spots.findIndex((s, i) => !s && i !== KEEPER_SPOT);
    if (spot < 0) return;
    setSpots((s) => s.map((x, i) => (i === spot ? p : x)));
    if (!captain && p.position !== "GK") setCaptain(p.slug);
  }
  function remove(p: ArenaPlayer) {
    setSpots((s) => s.map((x) => (x?.slug === p.slug ? null : x)));
    if (captain === p.slug) setCaptain(null);
  }
  function openList(spot: number) {
    setPosition(spot === KEEPER_SPOT ? "GK" : "all");
    list.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function fill() {
    const next = surprise(market.players);
    setSpots(next);
    setCaptain(inSquad(next).sort((a, b) => b.price - a.price)[0]?.slug ?? null);
  }

  async function save() {
    setSaving(true);
    try {
      await arenaRpc("fantasy_save_squad", {
        p_players: squad.map((p) => p.slug),
        p_captain: captain,
      });
      saved.current = {
        players: squad
          .map((p) => p.slug)
          .sort()
          .join(),
        captain,
      };
      toast.success(t("builder.saved"));
      await navigate({ to: "/fantasy-arena/play", ignoreBlocker: true });
    } catch (e) {
      toast.error(t(arenaErrorKey(e)));
      setSaving(false);
    }
  }

  const keepersOnly = squad.length === 4 && !spots[KEEPER_SPOT];
  const shown = market.players.filter(
    (p) => (position === "all" || p.position === position) && (club === "all" || p.club === club),
  );
  const captainPlayer = captain ? look.players.get(captain) : undefined;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[440px_1fr] lg:items-start">
      <section className="space-y-4 lg:sticky lg:top-24" aria-labelledby="builder-title">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-sm text-muted-foreground">
              {home.next
                ? t("builder.for", { number: home.next.number, when: when(home.next.locks_at) })
                : null}
            </p>
            <h1
              id="builder-title"
              className="font-display text-[28px] font-black tracking-[-0.03em]"
            >
              {t("builder.title")}
            </h1>
          </div>
          <p className="text-right leading-none" aria-live="polite">
            <span
              className={cn(
                "block font-display text-4xl font-black tracking-tight tnum",
                spent > SQUAD_BUDGET ? "text-destructive" : "text-primary",
              )}
            >
              {SQUAD_BUDGET - spent}
            </span>
            <span className="text-[13px] text-muted-foreground">{t("builder.left")}</span>
          </p>
        </div>
        <Pitch
          spots={spots}
          captain={captain}
          look={look}
          tag={(p) => p.price}
          onPlayer={(p) => setCaptain(p.slug)}
          playerLabel={(p) => t("builder.makeCaptain", { player: surname(p) })}
          onEmpty={openList}
          corner={(p) => (
            <button
              type="button"
              onClick={() => remove(p)}
              aria-label={t("builder.remove", { player: surname(p) })}
              className="absolute -right-4 -top-4 grid size-11 place-items-center"
            >
              <span className="grid size-7 place-items-center rounded-full bg-[#0C100D] text-white">
                <X className="size-4" aria-hidden />
              </span>
            </button>
          )}
        />
        <p className="text-center text-[15px]" aria-live="polite">
          {captainPlayer ? (
            <>
              <strong>{t("builder.captainIs", { player: surname(captainPlayer) })}</strong>{" "}
              <span className="text-muted-foreground">{t("builder.tapCaptain")}</span>
            </>
          ) : (
            <span className="text-muted-foreground">
              {t(squad.length ? "builder.needCaptain" : "builder.tapPlus")}
            </span>
          )}
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            className={cn(bigButton, "flex-1")}
            disabled={Boolean(problem) || saving || !dirty}
            onClick={() => void save()}
          >
            {saving
              ? t("builder.saving")
              : !dirty && !problem
                ? t("builder.isSaved")
                : t("builder.save")}
          </button>
          <button type="button" className={cn(quietButton, "min-h-[52px]")} onClick={fill}>
            <Shuffle className="size-4" aria-hidden /> {t("builder.surprise")}
          </button>
        </div>
        {problem && squad.length > 0 && (
          <p className="text-center text-sm text-muted-foreground">{t(`problem.${problem}`)}</p>
        )}
      </section>

      <section
        ref={list}
        className={cn(panel, "scroll-mt-24 space-y-4")}
        aria-labelledby="builder-list"
      >
        <h2 id="builder-list" className="font-display text-xl font-extrabold tracking-tight">
          {t(keepersOnly ? "builder.pickKeeper" : "builder.pick")}
        </h2>
        <div className="flex flex-wrap gap-2" role="group" aria-label={t("builder.positions")}>
          {(["all", ...ARENA_POSITIONS] as const).map((x) => (
            <button
              key={x}
              type="button"
              aria-pressed={position === x}
              onClick={() => setPosition(x)}
              className={cn(
                "min-h-11 rounded-full px-4 text-sm font-semibold",
                position === x ? "bg-primary text-primary-foreground" : "bg-muted",
              )}
            >
              {t(`position.${x}`)}
            </button>
          ))}
          <select
            value={club}
            onChange={(e) => setClub(e.target.value)}
            aria-label={t("builder.club")}
            className="min-h-11 rounded-full border border-input bg-background px-4 text-sm font-semibold"
          >
            <option value="all">{t("builder.allClubs")}</option>
            {market.clubs.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <ul className="divide-y divide-border">
          {shown.map((p) => {
            const picked = squad.some((s) => s.slug === p.slug);
            const why = picked ? null : addProblem(squad, p);
            const c = look.clubs.get(p.club);
            return (
              <li key={p.slug} className="flex items-center gap-3 py-2.5">
                <span className="h-14 w-[45px] shrink-0 overflow-hidden rounded-xl">
                  <PlayerFace player={p} club={c} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-bold">{p.name}</span>
                  <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Crest club={c} className="h-5" /> {t(`position.${p.position}`)}
                    {p.average !== null && <> · {t("builder.average", { points: p.average })}</>}
                  </span>
                  {why && squad.length > 0 && (
                    <span className="block text-xs text-[var(--arena-gold)]">
                      {t(`cannot.${why}`)}
                    </span>
                  )}
                </span>
                <span className="font-display text-lg font-black tnum">{p.price}</span>
                <button
                  type="button"
                  disabled={!picked && Boolean(why)}
                  onClick={() => (picked ? remove(p) : add(p))}
                  aria-label={t(picked ? "builder.remove" : "builder.add", { player: p.name })}
                  aria-pressed={picked}
                  className={cn(
                    "grid size-11 shrink-0 place-items-center rounded-2xl transition-transform active:scale-90 disabled:opacity-30 motion-reduce:transition-none",
                    picked ? "bg-primary text-primary-foreground" : "bg-muted",
                  )}
                >
                  {picked ? (
                    <Check className="size-5" aria-hidden />
                  ) : (
                    <Plus className="size-5" aria-hidden />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
