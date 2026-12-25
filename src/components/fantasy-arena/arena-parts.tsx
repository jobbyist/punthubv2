import { useTranslation } from "react-i18next";

import { useClock } from "@/components/fantasy-arena/arena-sport";
import type { ArenaClub, ArenaPlayer, Lookup, RoundBrief } from "@/lib/fantasy-arena";
import { surname } from "@/lib/fantasy-arena";
import { placePlayers, SPOT_SLOTS, type ArenaSport } from "@/lib/fantasy-rules";
import { formatShortDay, formatTime, saDayKey } from "@/lib/format";
import { cn } from "@/lib/utils";

export const panel = "rounded-3xl bg-card p-5";
export const bigButton =
  "inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-primary px-6 text-base font-bold text-primary-foreground transition-transform hover:brightness-105 active:scale-[.98] disabled:opacity-60 motion-reduce:transition-none sm:w-auto";
export const quietButton =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-input px-4 text-sm font-semibold transition-colors hover:bg-muted disabled:opacity-60";

export function Crest({ club, className }: { club: ArenaClub | undefined; className?: string }) {
  if (!club) return null;
  return (
    <img
      src={`/fantasy/club-${club.slug}.webp`}
      alt={club.name}
      width={212}
      height={208}
      className={cn("h-12 w-auto rounded-lg object-contain", className)}
    />
  );
}

/** The player's portrait; a player without one gets their club shirt and number. */
export function PlayerFace({ player, club }: { player: ArenaPlayer; club: ArenaClub | undefined }) {
  if (player.portrait)
    return (
      <img
        src={`/fantasy/player-${player.portrait}.webp`}
        alt=""
        width={220}
        height={270}
        loading="lazy"
        decoding="async"
        className="size-full origin-bottom scale-[1.16] object-cover object-bottom"
      />
    );
  const main = club?.color ?? "#1a271f";
  const trim = club?.color2 ?? "#4ade80";
  return (
    <svg viewBox="0 0 84 104" className="size-full" aria-hidden="true">
      <rect width="84" height="104" fill="#0c100d" />
      <rect width="84" height="104" fill={main} opacity=".38" />
      <path d="M42 0 60 104H24zM0 22l84 46v22L0 44z" fill={trim} opacity=".1" />
      <path
        d="M27 26 8 37l7 22 10-4v41h34V55l10 4 7-22-19-11c-3 5-8 8-15 8s-12-3-15-8z"
        fill={main}
        stroke={trim}
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path d="M27 26c3 5 8 8 15 8s12-3 15-8" fill="none" stroke={trim} strokeWidth="5" />
      <text
        x="42"
        y="76"
        textAnchor="middle"
        fill="#fff"
        fontFamily="Montserrat, sans-serif"
        fontWeight="900"
        fontSize="28"
      >
        {player.shirt}
      </text>
    </svg>
  );
}

/**
 * Where the five stand on the approved fields, in the order of SPOT_SLOTS. Football (390 x 570) has three forward, one in
 * the middle and the keeper at the back; rugby and basketball are 390 x 520.
 */
const SPOTS: Record<ArenaSport, readonly { left: string; top: string }[]> = {
  soccer: [
    { left: "50%", top: "3.2%" },
    { left: "16.2%", top: "25.6%" },
    { left: "83.8%", top: "25.6%" },
    { left: "50%", top: "38.6%" },
    { left: "50%", top: "72.6%" },
  ],
  rugby: [
    { left: "18.5%", top: "10.8%" },
    { left: "50%", top: "10.8%" },
    { left: "81.5%", top: "10.8%" },
    { left: "33.3%", top: "40.8%" },
    { left: "74.4%", top: "63.5%" },
  ],
  basketball: [
    { left: "50%", top: "11.5%" },
    { left: "17.9%", top: "23.1%" },
    { left: "82%", top: "23.1%" },
    { left: "28.2%", top: "63.5%" },
    { left: "71.8%", top: "63.5%" },
  ],
};
export const KEEPER_SPOT = 4;

/** The lines on the ground. */
const FIELDS: Record<ArenaSport, { box: string; height: number; lines: React.ReactNode }> = {
  soccer: {
    box: "aspect-[390/570] bg-[#1C6B3A]",
    height: 570,
    lines: (
      <>
        <path d="M0 0h390v95H0zM0 190h390v95H0zM0 380h390v95H0z" fill="#1F7540" />
        <g fill="none" stroke="#5FA878" strokeWidth="2">
          <path d="M14 14h362v542H14zM14 285h362M105 14v80h180v-80M105 556v-80h180v80" />
          <circle cx="195" cy="285" r="56" />
        </g>
      </>
    ),
  },
  rugby: {
    box: "aspect-[390/520] bg-[#14523A]",
    height: 520,
    lines: (
      <>
        <path d="M0 52h390v52H0zM0 156h390v52H0zM0 260h390v52H0zM0 364h390v52H0z" fill="#185E43" />
        <path d="M0 0h390v40H0zM0 480h390v40H0z" fill="#0F4530" />
        <g fill="none" stroke="#7FBF9F" strokeWidth="2">
          <path d="M14 40h362M14 480h362M14 260h362M14 40v440M376 40v440" />
          <path strokeDasharray="12 9" d="M14 150h362M14 370h362M14 210h362M14 310h362" />
          <path
            stroke="#F5F1DC"
            strokeWidth="4"
            d="M170 6v34M220 6v34M170 24h50M170 480v34M220 480v34M170 496h50"
          />
        </g>
      </>
    ),
  },
  basketball: {
    box: "aspect-[390/520] bg-[#9A5B2B]",
    height: 520,
    lines: (
      <>
        <path
          d="M0 0h39v520H0zM78 0h39v520H78zM156 0h39v520h-39zM234 0h39v520h-39zM312 0h39v520h-39z"
          fill="#A46331"
        />
        <path d="M130 14h130v170H130z" fill="#7A3F1B" />
        <g fill="none" stroke="#FBE9D0" strokeWidth="2.5">
          <path d="M14 14h362v492H14zM130 14v170h130V14" />
          <circle cx="195" cy="184" r="46" />
          <path d="M34 14v70c0 100 70 178 161 178s161-78 161-178V14M129 506a66 66 0 0 1 132 0" />
        </g>
        <path d="M165 26h60" stroke="#FBE9D0" strokeWidth="5" />
        <circle cx="195" cy="40" r="11" fill="none" stroke="#FF8A3D" strokeWidth="4" />
      </>
    ),
  },
};

/** Puts five players on their places, in the order they were saved. */
export function toSpots(
  slugs: string[],
  look: Lookup,
  sport: ArenaSport = "soccer",
): (ArenaPlayer | null)[] {
  const players = slugs.map((s) => look.players.get(s)).filter((p): p is ArenaPlayer => Boolean(p));
  return placePlayers(players, sport);
}

export function Pitch({
  sport = "soccer",
  spots,
  captain,
  look,
  tag,
  onPlayer,
  playerLabel,
  onEmpty,
  corner,
}: {
  sport?: ArenaSport;
  spots: (ArenaPlayer | null)[];
  captain: string | null;
  look: Lookup;
  /** The figure beside the name: price while building, points once playing. */
  tag: (p: ArenaPlayer) => string | number;
  onPlayer?: ((p: ArenaPlayer) => void) | undefined;
  playerLabel?: (p: ArenaPlayer) => string;
  onEmpty?: ((spot: number) => void) | undefined;
  corner?: ((p: ArenaPlayer) => React.ReactNode) | undefined;
}) {
  const { t } = useTranslation("fantasy-arena");
  const field = FIELDS[sport];
  return (
    <div
      className={cn("relative mx-auto w-full max-w-[440px] overflow-hidden rounded-3xl", field.box)}
    >
      <svg
        aria-hidden="true"
        viewBox={`0 0 390 ${field.height}`}
        className="absolute inset-0 size-full"
      >
        {field.lines}
      </svg>
      {SPOTS[sport].map((spot, i) => {
        const slot = SPOT_SLOTS[sport][i] ?? "any";
        const p = spots[i];
        const isCaptain = Boolean(p) && p!.slug === captain;
        const body = p ? (
          <>
            <span
              className={cn(
                "relative block aspect-[84/104] w-full overflow-hidden rounded-[18px] border-4 transition-colors duration-200",
                isCaptain ? "arena-pop border-[var(--arena-gold)]" : "border-white",
              )}
            >
              <PlayerFace player={p} club={look.clubs.get(p.club)} />
              {isCaptain && (
                <span className="absolute bottom-1 left-1 grid size-6 place-items-center rounded-full bg-[var(--arena-gold)] font-display text-xs font-black text-black">
                  {t("captain.short")}
                </span>
              )}
            </span>
            <span className="max-w-[118px] truncate rounded-xl bg-[#0C100D] px-2.5 py-1 text-[13px] font-bold text-white">
              {surname(p)} <span className="tnum text-primary">{tag(p)}</span>
            </span>
          </>
        ) : (
          <>
            <span className="grid aspect-[84/104] w-full place-items-center rounded-[18px] border-[3px] border-dashed border-white/60 bg-black/25 font-display text-3xl font-black text-white">
              +
            </span>
            <span className="rounded-xl bg-[#0C100D] px-2.5 py-1 text-[13px] font-bold text-white">
              {t(`slot.${slot}`)}
            </span>
          </>
        );
        const cls = "flex w-full flex-col items-center gap-1";
        return (
          <div key={i} className="absolute w-[21.6%] -translate-x-1/2" style={spot}>
            {p && onPlayer ? (
              <button
                type="button"
                className={cls}
                onClick={() => onPlayer(p)}
                aria-label={playerLabel?.(p)}
                aria-pressed={isCaptain}
              >
                {body}
              </button>
            ) : !p && onEmpty ? (
              <button
                type="button"
                className={cls}
                onClick={() => onEmpty(i)}
                aria-label={t(`addSlot.${slot}`)}
              >
                {body}
              </button>
            ) : (
              <div className={cls}>{body}</div>
            )}
            {p && corner?.(p)}
          </div>
        );
      })}
    </div>
  );
}

/** "today at 19:00", "tomorrow at 19:00" or "Sat 26 Dec at 19:00", always South African time. */
export function useWhen() {
  const { t } = useTranslation("fantasy-arena");
  return (iso: string) => {
    const time = formatTime(iso);
    const key = saDayKey(iso);
    if (key === saDayKey(Date.now())) return t("when.today", { time });
    if (key === saDayKey(Date.now() + 86_400_000)) return t("when.tomorrow", { time });
    return t("when.day", { day: formatShortDay(iso), time });
  };
}

export function useRoundName() {
  const { t } = useTranslation("fantasy-arena");
  return (r: Pick<RoundBrief, "kind" | "number">) =>
    t(`round.name.${r.kind}`, { number: r.number });
}

export function LiveTag({ minute, sport = "soccer" }: { minute: number; sport?: ArenaSport }) {
  const clock = useClock();
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/15 px-2.5 py-1 text-xs font-bold text-primary">
      <span className="arena-pulse size-2 rounded-full bg-primary" aria-hidden="true" />
      {clock(minute, sport)}
    </span>
  );
}

export function ArenaLoading() {
  const { t } = useTranslation("fantasy-arena");
  return (
    <div role="status" aria-label={t("states.loading")} className="space-y-4">
      <div className="arena-pulse h-40 rounded-3xl bg-card" />
      <div className="arena-pulse h-64 rounded-3xl bg-card" />
    </div>
  );
}

export function ArenaMessage({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: React.ReactNode;
}) {
  return (
    <div className={cn(panel, "space-y-3 py-10 text-center")}>
      <h2 className="font-display text-xl font-extrabold">{title}</h2>
      <p className="mx-auto max-w-sm text-[15px] text-muted-foreground">{body}</p>
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}

export function ArenaFailed({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation("fantasy-arena");
  return (
    <ArenaMessage
      title={t("states.failedTitle")}
      body={t("states.failedBody")}
      action={
        <button type="button" className={bigButton} onClick={onRetry}>
          {t("states.retry")}
        </button>
      }
    />
  );
}

export function StaleNote() {
  const { t } = useTranslation("fantasy-arena");
  return (
    <p role="status" className="rounded-2xl bg-muted px-4 py-3 text-sm text-muted-foreground">
      {t("states.stale")}
    </p>
  );
}
