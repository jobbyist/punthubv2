import { Hourglass } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { bigButton, quietButton } from "@/components/fantasy-arena/arena-parts";
import { Backdrop, storyTitle } from "@/components/fantasy-arena/story/story-parts";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { arenaRpc } from "@/lib/fantasy-access";
import { arenaErrorKey, useArena } from "@/lib/fantasy-arena";
import {
  ATTACKS,
  DEFENCES,
  type FaceoffCall,
  type FaceoffHome,
  type FaceoffMatch,
  type Rivalry,
} from "@/lib/faceoff";
import { cn } from "@/lib/utils";

type Entry = Pick<FaceoffHome, "free_left" | "price" | "credits" | "pro_left">;

/** What an entry costs this member now, in words: "Free, 2 left" or "1 credit". */
export function useEntryCost() {
  const { t } = useTranslation("fantasy-arena");
  return (e: Pick<Entry, "free_left" | "price">) =>
    e.free_left > 0
      ? t("faceoff.entryFree", { count: e.free_left })
      : t("credits", { count: e.price ?? 1 });
}
export const canEnter = (e: Entry) => e.free_left > 0 || e.pro_left + e.credits >= (e.price ?? 1);

export function useRivalryLine() {
  const { t } = useTranslation("fantasy-arena");
  return (r: Rivalry | null) => {
    if (!r || r.won + r.lost + r.drawn === 0) return t("faceoff.notPlayed");
    if (r.won === r.lost) return t("faceoff.level", { won: r.won, lost: r.lost });
    return r.won > r.lost
      ? t("faceoff.lead", { won: r.won, lost: r.lost })
      : t("faceoff.trail", { won: r.won, lost: r.lost });
  };
}

/** Seconds left to call, counted on the server's clock. */
export function Countdown({
  deadline,
  now,
  onDone,
}: {
  deadline: string;
  now: string;
  onDone: () => void;
}) {
  const { t } = useTranslation("fantasy-arena");
  const [left, setLeft] = useState(() => Math.max(0, Date.parse(deadline) - Date.parse(now)));
  useEffect(() => {
    const end = Date.now() + (Date.parse(deadline) - Date.parse(now));
    const tick = () => {
      const ms = Math.max(0, end - Date.now());
      setLeft(ms);
      if (ms === 0) {
        clearInterval(timer);
        onDone();
      }
    };
    const timer = setInterval(tick, 1_000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deadline]);
  const minutes = Math.floor(left / 60_000);
  const hours = Math.floor(minutes / 60);
  return (
    <span
      role="timer"
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full bg-card px-3 py-1.5 text-[13px] font-bold tnum",
        left < 10_000 && "text-[#FF9B7A]",
      )}
    >
      <Hourglass className="size-3.5" aria-hidden />
      {hours > 0
        ? t("faceoff.hoursLeft", { count: hours })
        : minutes > 0
          ? t("faceoff.minutesLeft", { count: minutes })
          : t("faceoff.secondsLeft", { count: Math.ceil(left / 1_000) })}
    </span>
  );
}

const DEFENDERS: Record<(typeof DEFENCES)[number], [number, number][]> = {
  deep: [
    [150, 92],
    [195, 104],
    [240, 92],
  ],
  press: [
    [150, 190],
    [195, 176],
    [244, 192],
  ],
  show: [
    [176, 150],
    [214, 150],
    [92, 110],
  ],
};
const PATHS: Record<(typeof ATTACKS)[number], string> = {
  middle: "M195 236C195 190 195 140 195 66",
  wide: "M195 236C90 220 40 150 96 92 120 70 150 62 182 62",
  keep: "M195 236c40-14 60-34 24-50s-66-4-46 20",
};

/** The pitch from behind the attack: where the ball could go, and where the defence stands. */
export function CallPitch({
  attack,
  defence,
  className,
}: {
  attack: FaceoffCall | null;
  defence: FaceoffCall | null;
  className?: string;
}) {
  const line = ATTACKS.find((a) => a === attack);
  const wall = DEFENCES.find((d) => d === defence);
  return (
    <div className={cn("relative overflow-hidden rounded-3xl bg-[#1C6B3A]", className)}>
      <svg
        aria-hidden="true"
        viewBox="0 0 390 270"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 size-full"
      >
        <path d="M0 0h390v45H0zM0 90h390v45H0zM0 180h390v45H0z" fill="#1F7540" />
        <g fill="none" stroke="#5FA878" strokeWidth="2">
          <path d="M40 24h310v260H40zM110 24v72h170V24M150 96c10 18 80 18 90 0" />
        </g>
        <path d="M160 24V6h70v18" fill="none" stroke="#fff" strokeWidth="4" />
        {ATTACKS.map((a) => (
          <path
            key={a}
            d={PATHS[a]}
            fill="none"
            stroke={a === line ? "#FFD54A" : "rgba(255,255,255,.35)"}
            strokeWidth={a === line ? 5 : 3}
            strokeLinecap="round"
            strokeDasharray={a === line ? undefined : "2 12"}
          />
        ))}
        {wall &&
          DEFENDERS[wall].map(([x, y], i) => (
            <g key={i} className="arena-in">
              <ellipse cx={x} cy={y + 20} rx="13" ry="4" fill="#000" opacity=".35" />
              <rect x={x - 9} y={y - 8} width="18" height="24" rx="6" fill="#0C100D" />
              <circle cx={x} cy={y - 16} r="8.5" fill="#8a5a3c" />
            </g>
          ))}
        <g>
          <ellipse cx="195" cy="262" rx="13" ry="4" fill="#000" opacity=".35" />
          <rect x="186" y="232" width="18" height="24" rx="6" fill="#fff" />
          <circle cx="195" cy="224" r="8.5" fill="#5a3a26" />
          <circle cx="211" cy="258" r="6" fill="#fff" />
        </g>
      </svg>
    </div>
  );
}

/** Confirms a challenge: who, how fast and what it costs, before anything is taken. */
export function ChallengeSheet({
  to,
  entry,
  onClose,
  onSent,
}: {
  /** A username, null for a link anyone with access can take, undefined when closed. */
  to: string | null | undefined;
  entry: Entry;
  onClose: () => void;
  onSent: (match: FaceoffMatch) => void;
}) {
  const { t } = useTranslation("fantasy-arena");
  const [speed, setSpeed] = useState<"slow" | "live">("slow");
  const [busy, setBusy] = useState(false);
  const cost = useEntryCost();
  async function send() {
    setBusy(true);
    try {
      onSent(
        await arenaRpc<FaceoffMatch>("fantasy_faceoff_create", {
          p_opponent: to ?? null,
          p_speed: speed,
        }),
      );
    } catch (e) {
      toast.error(t(arenaErrorKey(e)));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Drawer open={to !== undefined} onOpenChange={(open) => !open && onClose()}>
      <DrawerContent className="stage arena">
        <div className="mx-auto w-full max-w-[520px] px-4 pb-6">
          <DrawerHeader className="px-0">
            <DrawerTitle className="font-display text-2xl font-black tracking-tight">
              {to ? t("faceoff.challengeName", { name: to }) : t("faceoff.inviteTitle")}
            </DrawerTitle>
            <DrawerDescription>{t("faceoff.challengeBody")}</DrawerDescription>
          </DrawerHeader>
          <div role="radiogroup" aria-label={t("faceoff.speed")} className="space-y-2.5">
            {(["slow", "live"] as const).map((s) => (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={speed === s}
                onClick={() => setSpeed(s)}
                className={cn(
                  "w-full rounded-[18px] border-2 p-4 text-left",
                  speed === s ? "border-primary bg-[#143321]" : "border-border bg-card",
                )}
              >
                <span className="block font-bold">{t(`faceoff.speeds.${s}.title`)}</span>
                <span className="block text-sm text-muted-foreground">
                  {t(`faceoff.speeds.${s}.body`)}
                </span>
              </button>
            ))}
          </div>
          <p className="flex justify-between py-4">
            <span className="text-muted-foreground">{t("faceoff.yourEntry")}</span>
            <strong className="text-primary">{cost(entry)}</strong>
          </p>
          {canEnter(entry) ? (
            <button
              type="button"
              disabled={busy}
              className={cn(bigButton, "!w-full")}
              onClick={() => void send()}
            >
              {t(to ? "faceoff.send" : "faceoff.makeLink")}
            </button>
          ) : (
            <a href="/wallet" className={cn(bigButton, "!w-full")}>
              {t("getCredits")}
            </a>
          )}
          <p className="pt-3 text-center text-sm leading-relaxed text-muted-foreground">
            {t("faceoff.fairEntry")}
          </p>
        </div>
      </DrawerContent>
    </Drawer>
  );
}

/** Somebody's challenge, with what it costs before it is accepted. */
export function Challenge({
  name,
  speed,
  busy,
  onAccept,
  onDecline,
}: {
  name: string;
  speed: "slow" | "live";
  busy: boolean;
  onAccept: () => Promise<unknown>;
  onDecline?: () => Promise<unknown>;
}) {
  const { t } = useTranslation("fantasy-arena");
  const cost = useEntryCost();
  const { data } = useArena(() => arenaRpc<FaceoffHome>("fantasy_faceoff_home"), "faceoff-entry");
  const [stopped, setStopped] = useState(false);
  const row = "flex justify-between gap-4";
  return (
    <div className="mx-auto max-w-[520px] space-y-4">
      <div className="relative h-[230px] overflow-hidden rounded-3xl bg-card">
        <Backdrop set="tunnel" />
      </div>
      <h1 className={cn(storyTitle, "text-4xl")}>{t("faceoff.wants", { name })}</h1>
      <p className="leading-relaxed text-[#D5DDD7]">{t("faceoff.lead1")}</p>
      <dl className="space-y-2 rounded-[20px] bg-card p-4">
        <div className={row}>
          <dt className="text-[#D5DDD7]">{t("faceoff.speed")}</dt>
          <dd className="text-right font-bold">{t(`faceoff.speeds.${speed}.title`)}</dd>
        </div>
        <div className={row}>
          <dt className="text-[#D5DDD7]">{t("faceoff.yourEntry")}</dt>
          <dd className="text-right font-bold text-primary">{data ? cost(data) : "…"}</dd>
        </div>
      </dl>
      {data && !canEnter(data) ? (
        <a href="/wallet" className={cn(bigButton, "!w-full")}>
          {t("getCredits")}
        </a>
      ) : (
        <button
          type="button"
          disabled={busy || !data}
          className={cn(bigButton, "!w-full")}
          onClick={() => void onAccept()}
        >
          {t("faceoff.accept")}
        </button>
      )}
      {onDecline && (
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={busy}
            className={cn(quietButton, "min-h-[50px] text-base")}
            onClick={() => void onDecline()}
          >
            {t("faceoff.notNow")}
          </button>
          <button
            type="button"
            disabled={busy || stopped}
            className={cn(quietButton, "min-h-[50px] text-base")}
            onClick={() => {
              arenaRpc("fantasy_faceoff_set_challenges", { p_off: true })
                .then(() => {
                  setStopped(true);
                  toast.success(t("faceoff.challengesOff"));
                })
                .catch((e: unknown) => toast.error(t(arenaErrorKey(e))));
            }}
          >
            {t("faceoff.stop")}
          </button>
        </div>
      )}
    </div>
  );
}
