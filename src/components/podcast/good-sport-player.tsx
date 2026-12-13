import { Pause, Play, RotateCcw, RotateCw, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Equalizer, PingRing } from "@/components/motion/kit";

function clock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "—:—";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

/**
 * The Good Sport player. A custom control set over a hidden audio element: play and pause, skip back 15 and
 * forward 30 seconds, a seek bar with elapsed and total time, mute, and a level meter that moves only while audio
 * plays. Before the audio exists, or when a visitor is not signed in, it shows the same player at rest and the
 * play button asks them to join (episode playback is for members).
 */
export function GoodSportPlayer({
  audioUrl,
  signedIn,
  onRequireAuth,
  restLabel,
}: {
  audioUrl: string | undefined;
  signedIn: boolean;
  onRequireAuth: () => void;
  /** Shown under the bar when there is nothing to play yet, e.g. "Premieres March 2027". */
  restLabel: string;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [muted, setMuted] = useState(false);
  const [failed, setFailed] = useState(false);

  const live = Boolean(audioUrl) && signedIn;

  useEffect(() => {
    if (!live) setPlaying(false);
  }, [live]);

  async function toggle() {
    if (!signedIn) return onRequireAuth();
    const el = audio.current;
    if (!audioUrl || !el) return;
    try {
      if (el.paused) await el.play();
      else el.pause();
    } catch {
      setFailed(true);
    }
  }

  const skip = (by: number) => {
    const el = audio.current;
    if (!el || !live) return;
    el.currentTime = Math.max(0, Math.min(el.duration || Infinity, el.currentTime + by));
  };

  const pct = duration > 0 ? Math.min(100, (time / duration) * 100) : 0;
  const disabled = signedIn && !audioUrl;

  return (
    <div className="mt-4" role="group" aria-label="The Good Sport player">
      {live && (
        <audio
          ref={audio}
          src={audioUrl}
          preload="none"
          muted={muted}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => setPlaying(false)}
          onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
          onError={() => setFailed(true)}
        />
      )}

      <div className="flex items-center justify-between gap-3">
        <Equalizer playing={playing} bars={22} className="h-7 flex-1" />
        <button
          type="button"
          onClick={() => setMuted((m) => !m)}
          disabled={!live}
          aria-label={muted ? "Unmute" : "Mute"}
          aria-pressed={muted}
          className="grid size-8 shrink-0 place-items-center rounded-full text-white/50 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-40"
        >
          {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
        </button>
      </div>

      <div className="mt-3 flex items-center gap-3">
        <button
          type="button"
          onClick={() => skip(-15)}
          disabled={!live}
          aria-label="Back 15 seconds"
          className="grid size-9 shrink-0 place-items-center rounded-full text-white/60 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-30"
        >
          <RotateCcw className="size-4" />
        </button>
        <span className="relative shrink-0 rounded-full">
          <button
            type="button"
            onClick={() => void toggle()}
            disabled={disabled}
            aria-label={playing ? "Pause podcast" : "Play podcast"}
            className="relative grid size-12 place-items-center rounded-full bg-[#16A34A] text-white shadow-lg shadow-[#16A34A]/30 transition-transform active:scale-95 disabled:opacity-50"
          >
            {playing ? <Pause className="size-5" /> : <Play className="ml-0.5 size-5" />}
          </button>
          {!playing && !disabled && <PingRing />}
        </span>
        <button
          type="button"
          onClick={() => skip(30)}
          disabled={!live}
          aria-label="Forward 30 seconds"
          className="grid size-9 shrink-0 place-items-center rounded-full text-white/60 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-30"
        >
          <RotateCw className="size-4" />
        </button>

        <div className="min-w-0 flex-1">
          <div className="relative h-5">
            <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full origin-left rounded-full bg-[#4ADE80] transition-[width] duration-200 ease-linear"
                style={{ width: `${live ? pct : 8}%` }}
              />
            </div>
            <input
              type="range"
              min={0}
              max={duration > 0 ? Math.floor(duration) : 0}
              step={1}
              value={Math.floor(time)}
              disabled={!live || duration <= 0}
              aria-label="Seek"
              aria-valuetext={`${clock(time)} of ${clock(duration)}`}
              onChange={(e) => {
                const el = audio.current;
                if (el) el.currentTime = Number(e.target.value);
                setTime(Number(e.target.value));
              }}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-default"
            />
          </div>
          <div className="mt-1 flex justify-between text-[9px] font-semibold uppercase tracking-wider text-white/40 tnum">
            <span>{live ? clock(time) : restLabel}</span>
            <span>{live ? clock(duration) : "—:—"}</span>
          </div>
        </div>
      </div>

      {failed && (
        <p role="alert" className="mt-2 text-xs text-red-300">
          The audio could not be played right now. Please try again shortly.
        </p>
      )}
    </div>
  );
}
