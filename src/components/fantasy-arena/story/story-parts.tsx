import { Pause, Play } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { TRUST_MAX } from "@/lib/arena-story/engine";
import type { StorySet } from "@/lib/arena-story/pack";
import { cn } from "@/lib/utils";

export const tile =
  "w-full rounded-[18px] border border-input bg-muted px-4 py-3 text-left transition-[filter,transform] hover:brightness-125 active:scale-[.985] motion-reduce:transition-none";
export const storyTitle = "font-display font-black leading-[1.08] tracking-[-0.045em] text-balance";

/* ---------- Voices: one at a time, off until asked for ---------- */

interface Voice {
  /** Every line plays by itself when this is on. */
  auto: boolean;
  setAuto: (on: boolean) => void;
  playing: string | null;
  toggle: (src: string) => void;
  /** One after the other. Whatever was playing makes way. */
  play: (...srcs: string[]) => void;
  stop: () => void;
}
const VoiceContext = createContext<Voice | null>(null);

export function VoiceProvider({ children }: { children: React.ReactNode }) {
  // One player for the whole episode: phones only let sound start by itself on a player a tap has started before.
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const [auto, setAutoState] = useState(false);
  const stop = useCallback(() => {
    if (audio.current) {
      audio.current.onended = audio.current.onerror = null;
      audio.current.pause();
    }
    setPlaying(null);
  }, []);
  const play = useCallback(
    (...srcs: string[]) => {
      stop();
      const [src, ...rest] = srcs;
      if (!src) return;
      const a = (audio.current ??= new Audio());
      const next = () => play(...rest);
      a.onended = next;
      a.onerror = next;
      a.src = src;
      setPlaying(src);
      a.play().catch((e: unknown) => {
        // Not allowed to start by itself: show the play button again. Making way for the next voice is no error.
        if ((e as Error)?.name === "NotAllowedError") stop();
      });
    },
    [stop],
  );
  const toggle = useCallback(
    (src: string) => (playing === src ? stop() : play(src)),
    [playing, play, stop],
  );
  const setAuto = useCallback(
    (on: boolean) => {
      setAutoState(on);
      if (!on) stop();
    },
    [stop],
  );
  useEffect(() => stop, [stop]);
  return (
    <VoiceContext.Provider value={{ auto, setAuto, playing, toggle, play, stop }}>
      {children}
    </VoiceContext.Provider>
  );
}
export function useVoice() {
  const voice = useContext(VoiceContext);
  if (!voice) throw new Error("useVoice needs a VoiceProvider");
  return voice;
}

/** Plays what is on the screen, in order, when voices play by themselves. */
export function useSpoken(...srcs: (string | undefined)[]) {
  const { auto, play } = useVoice();
  const list = srcs.filter(Boolean).join("\n");
  useEffect(() => {
    if (auto) play(...list.split("\n").filter(Boolean));
  }, [auto, list, play]);
}

export function VoiceButton({ src, name }: { src: string; name: string }) {
  const { t } = useTranslation("fantasy-arena");
  const { playing, toggle } = useVoice();
  const on = playing === src;
  const Icon = on ? Pause : Play;
  return (
    <button
      type="button"
      onClick={() => toggle(src)}
      aria-label={t(on ? "story.stopVoice" : "story.hearVoice", { name })}
      className={cn(
        "grid size-11 shrink-0 place-items-center rounded-2xl",
        on ? "bg-[var(--arena-gold)] text-[#2B1F00]" : "bg-[#0C100D] text-[var(--arena-gold)]",
      )}
    >
      <Icon className="size-5 fill-current" aria-hidden />
    </button>
  );
}

/** A line of the story: white speech bubble for a speaker, plain words for the narrator. */
export function Bubble({
  name,
  text,
  voice,
}: {
  name?: string | undefined;
  text: string;
  voice?: string | undefined;
}) {
  const { t } = useTranslation("fantasy-arena");
  if (!name)
    return (
      <p className="flex items-center gap-3 rounded-[22px] bg-card px-5 py-4 text-[17px] leading-relaxed">
        <span className="flex-1">{text}</span>
        {voice && <VoiceButton src={voice} name={t("story.narrator")} />}
      </p>
    );
  return (
    <div className="flex items-start gap-3 rounded-[22px] bg-white px-[18px] py-4 text-[#0C100D]">
      <p className="flex-1 space-y-1">
        <span className="block text-sm font-bold text-[#00702F]">{name}</span>
        <span className="block text-lg font-medium leading-snug">{text}</span>
      </p>
      {voice && <VoiceButton src={voice} name={name} />}
    </div>
  );
}

export function TrustPips({ value, name }: { value: number; name: string }) {
  const { t } = useTranslation("fantasy-arena");
  return (
    <span
      role="img"
      aria-label={t("story.trust", { name, value, max: TRUST_MAX })}
      className="flex gap-1.5"
    >
      {Array.from({ length: TRUST_MAX }, (_, i) => (
        <span
          key={i}
          className={cn(
            "h-2 flex-1 rounded-full transition-colors duration-300",
            i < value ? "bg-[var(--arena-gold)]" : "bg-[#2C362F]",
          )}
        />
      ))}
    </span>
  );
}

export function Face({
  src,
  className,
  alt = "",
}: {
  src: string | undefined;
  className?: string;
  alt?: string;
}) {
  return (
    <span className={cn("block overflow-hidden rounded-2xl bg-card", className)}>
      {src && (
        <img
          src={src}
          alt={alt}
          className="size-full scale-[1.3] object-cover object-[50%_22%]"
          decoding="async"
        />
      )}
    </span>
  );
}

/* ---------- Drawn places ---------- */

const SHIRT = "M27 26 8 37l7 22 10-4v41h34V55l10 4 7-22-19-11c-3 5-8 8-15 8s-12-3-15-8z";

/** The app's own drawings, so an episode looks finished before any picture loads. */
export function Backdrop({
  set = "tunnel",
  shirts = [],
}: {
  set?: StorySet | undefined;
  shirts?: number[];
}) {
  if (set === "pitch") return <PitchView />;
  if (set === "dressing" || set === "away") {
    const home = set === "dressing";
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 390 500"
        preserveAspectRatio="xMidYMin slice"
        className="absolute inset-0 size-full"
      >
        <rect width="390" height="500" fill={home ? "#0D1711" : "#0B0F14"} />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <g key={i} transform={`translate(${3 + i * 65} 26)`}>
            <rect width="59" height="404" rx="8" fill={home ? "#17251C" : "#161D26"} />
            <path
              d="M19 18h20M19 25h20"
              stroke={home ? "#2C3D32" : "#2B3745"}
              strokeWidth="3"
              strokeLinecap="round"
            />
          </g>
        ))}
        {shirts.slice(0, 5).map((n, i) => (
          <g key={n} transform={`translate(${10 + i * 76} 58) scale(.84)`} opacity=".6">
            <path d={SHIRT} fill="#16A34A" stroke="#fff" strokeWidth="2.5" strokeLinejoin="round" />
            <text
              x="42"
              y="76"
              textAnchor="middle"
              fill="#fff"
              fontFamily="Montserrat, sans-serif"
              fontWeight="900"
              fontSize={n > 9 ? 22 : 28}
            >
              {n}
            </text>
          </g>
        ))}
        <rect y="430" width="390" height="12" fill={home ? "#3B2A1A" : "#232B35"} />
        <rect y="442" width="390" height="70" fill={home ? "#0A120D" : "#090C10"} />
      </svg>
    );
  }
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 390 420"
      preserveAspectRatio="xMidYMax slice"
      className="absolute inset-0 size-full"
    >
      <rect width="390" height="420" fill="#060A07" />
      <path d="M120 420 176 300h38l56 120z" fill="#14321F" />
      {[0, 1, 2, 3, 4].map((i) => {
        const w = 360 - i * 72;
        const x = (390 - w) / 2;
        const top = 30 + i * 46;
        const foot = 420 - i * 30;
        return (
          <path
            key={i}
            className="arena-arch"
            style={{ animationDelay: `${(4 - i) * 140}ms` }}
            d={`M${x} ${foot}V${top + w / 2}a${w / 2} ${w / 2} 0 0 1 ${w} 0V${foot}`}
            fill="none"
            stroke={i === 4 ? "#FFD54A" : "#4ADE80"}
            strokeOpacity={0.25 + i * 0.17}
            strokeWidth={9 - i}
            strokeLinecap="round"
          />
        );
      })}
    </svg>
  );
}

function PitchView() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 390 280"
      preserveAspectRatio="xMidYMid slice"
      className="absolute inset-0 size-full"
    >
      <rect width="390" height="280" fill="#0C1A12" />
      <g fill="#2C3D32">
        {Array.from({ length: 48 }, (_, i) => (
          <circle
            key={i}
            cx={(i * 37 + 11) % 390}
            cy={14 + ((i * 9) % 45)}
            r={2 + (i % 3) * 0.6}
            fill={i % 11 === 3 ? "#4ADE80" : i % 13 === 5 ? "#FFD54A" : undefined}
          />
        ))}
      </g>
      <path d="M70 66h250l150 234H-80z" fill="#1C6B3A" />
      <path d="M56 88h278l17 26H39zM21 142h348l21 34H0zM-24 212h438l30 46H-54z" fill="#1F7540" />
      <g fill="none" stroke="#7FC296" strokeWidth="2">
        <path d="M70 66h250M118 66l-22 56h198l-22-56M-30 222h450M150 122c10 16 80 16 90 0" />
      </g>
      <path d="M158 66V34h74v32" fill="none" stroke="#fff" strokeWidth="4" />
      <path
        d="M164 40h62M164 48h62M164 56h62M176 36v30M190 36v30M204 36v30M218 36v30"
        stroke="#fff"
        opacity=".4"
      />
    </svg>
  );
}
