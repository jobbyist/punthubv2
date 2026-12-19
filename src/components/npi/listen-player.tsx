import { Headphones, Pause, Play, Square } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { trackEvent } from "@/lib/analytics";
import { issueScript, issueWords, type NpiIssue } from "@/lib/npi-issue";

const SPEEDS = [1, 1.25, 1.5] as const;
/** Long utterances are cut off by some browsers, so the script is spoken in sentence-sized pieces. */
const CHUNK = 220;

function chunks(text: string): string[] {
  const out: string[] = [];
  let cur = "";
  for (const s of text.match(/[^.!?]+[.!?]*\s*/g) ?? [text]) {
    if ((cur + s).length > CHUNK && cur) {
      out.push(cur.trim());
      cur = "";
    }
    cur += s;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

function pickVoice(): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis.getVoices();
  return (
    voices.find((v) => v.lang === "en-ZA") ??
    voices.find((v) => v.lang === "en-GB") ??
    voices.find((v) => v.lang.startsWith("en")) ??
    null
  );
}

/**
 * "Listen to this". Plays the issue's narrated MP3 when it has one (Google Chirp 3 HD, set in Admin); otherwise the
 * reader's own device reads the issue aloud, so nothing is sent anywhere. Reports the section being read so the page
 * can highlight it.
 */
export function ListenPlayer({
  issue,
  onSection,
  id = "listen",
}: {
  issue: NpiIssue;
  onSection?: (sectionId: string | null) => void;
  id?: string;
}) {
  const { t } = useTranslation("common");
  const parts = useMemo(
    () => issueScript(issue).flatMap((p) => chunks(p.text).map((text) => ({ id: p.id, text }))),
    [issue],
  );
  const minutes = Math.max(1, Math.round(issueWords(issue) / 160));
  const [supported, setSupported] = useState<boolean | null>(null);
  const [state, setState] = useState<"idle" | "playing" | "paused">("idle");
  const [index, setIndex] = useState(0);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const run = useRef(0);

  useEffect(() => {
    setSupported(
      Boolean(issue.audioUrl) || (typeof window !== "undefined" && "speechSynthesis" in window),
    );
    return () => {
      run.current += 1;
      if (typeof window !== "undefined" && "speechSynthesis" in window)
        window.speechSynthesis.cancel();
    };
  }, [issue.audioUrl]);

  const speakFrom = useCallback(
    (start: number, rate: number) => {
      const synth = window.speechSynthesis;
      synth.cancel();
      const token = ++run.current;
      const voice = pickVoice();
      const say = (i: number) => {
        if (token !== run.current) return;
        const part = parts[i];
        if (!part) {
          setState("idle");
          setIndex(0);
          onSection?.(null);
          trackEvent("npi_listen_finished", {
            volume: issue.volume,
            slug: issue.slug,
            kind: "device",
          });
          return;
        }
        setIndex(i);
        onSection?.(part.id);
        const u = new SpeechSynthesisUtterance(part.text);
        u.rate = rate;
        if (voice) {
          u.voice = voice;
          u.lang = voice.lang;
        } else u.lang = "en-ZA";
        u.onend = () => say(i + 1);
        u.onerror = (e) => {
          if (e.error !== "interrupted" && e.error !== "canceled") say(i + 1);
        };
        synth.speak(u);
      };
      say(start);
    },
    [parts, onSection, issue.volume, issue.slug],
  );

  function play() {
    if (issue.audioUrl) {
      const a = audioRef.current;
      if (!a) return;
      a.playbackRate = speed;
      void a.play();
      setState("playing");
      return;
    }
    if (state === "paused") {
      window.speechSynthesis.resume();
      setState("playing");
      return;
    }
    trackEvent("npi_listen_started", { volume: issue.volume, slug: issue.slug, kind: "device" });
    setState("playing");
    speakFrom(index, speed);
  }

  function pause() {
    if (issue.audioUrl) audioRef.current?.pause();
    else window.speechSynthesis.pause();
    setState("paused");
  }

  function stop() {
    if (issue.audioUrl) {
      const a = audioRef.current;
      if (a) {
        a.pause();
        a.currentTime = 0;
      }
    } else {
      run.current += 1;
      window.speechSynthesis.cancel();
    }
    setState("idle");
    setIndex(0);
    onSection?.(null);
  }

  function changeSpeed(next: (typeof SPEEDS)[number]) {
    setSpeed(next);
    if (issue.audioUrl) {
      if (audioRef.current) audioRef.current.playbackRate = next;
    } else if (state === "playing") speakFrom(index, next);
  }

  const progress = issue.audioUrl ? null : Math.round((index / Math.max(1, parts.length)) * 100);

  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="border border-border bg-card p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center gap-3">
        <span
          className="grid size-10 shrink-0 place-items-center bg-ink text-ink-foreground"
          aria-hidden
        >
          <Headphones className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id={`${id}-title`} className="text-base font-extrabold">
            {t("npi.mag.listen.title")}
          </h2>
          <p className="text-xs text-muted-foreground">
            {issue.audioUrl
              ? t("npi.mag.listen.narrated", { count: minutes })
              : t("npi.mag.listen.device", { count: minutes })}
          </p>
        </div>
        {supported === false ? (
          <p className="text-sm text-muted-foreground">{t("npi.mag.listen.unsupported")}</p>
        ) : (
          <div className="flex items-center gap-2">
            {state === "playing" ? (
              <button
                type="button"
                onClick={pause}
                className="inline-flex h-10 items-center gap-2 bg-primary px-4 text-sm font-bold text-primary-foreground hover:bg-primary/90"
              >
                <Pause className="size-4" aria-hidden /> {t("npi.mag.listen.pause")}
              </button>
            ) : (
              <button
                type="button"
                onClick={play}
                disabled={supported === null}
                className="inline-flex h-10 items-center gap-2 bg-primary px-4 text-sm font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
              >
                <Play className="size-4" aria-hidden />{" "}
                {state === "paused" ? t("npi.mag.listen.resume") : t("npi.mag.listen.play")}
              </button>
            )}
            {state !== "idle" && (
              <button
                type="button"
                onClick={stop}
                aria-label={t("npi.mag.listen.stop")}
                className="grid size-10 place-items-center border border-border hover:bg-muted"
              >
                <Square className="size-4" aria-hidden />
              </button>
            )}
            <label className="sr-only" htmlFor={`${id}-speed`}>
              {t("npi.mag.listen.speed")}
            </label>
            <select
              id={`${id}-speed`}
              value={speed}
              onChange={(e) => changeSpeed(Number(e.target.value) as (typeof SPEEDS)[number])}
              className="h-10 border border-border bg-background px-2 text-sm"
            >
              {SPEEDS.map((s) => (
                <option key={s} value={s}>
                  {s}×
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
      {issue.audioUrl ? (
        <audio
          ref={audioRef}
          src={issue.audioUrl}
          preload="none"
          controls
          className="mt-3 w-full"
          onPlay={() => {
            setState("playing");
            trackEvent("npi_listen_started", {
              volume: issue.volume,
              slug: issue.slug,
              kind: "narrated",
            });
          }}
          onPause={() => setState((s) => (s === "playing" ? "paused" : s))}
          onEnded={() => {
            setState("idle");
            trackEvent("npi_listen_finished", {
              volume: issue.volume,
              slug: issue.slug,
              kind: "narrated",
            });
          }}
        />
      ) : (
        state !== "idle" &&
        progress !== null && (
          <div
            className="mt-3 h-1 w-full bg-muted"
            role="progressbar"
            aria-label={t("npi.mag.listen.progress")}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
          >
            <div
              className="h-full bg-primary transition-[width]"
              style={{ width: `${progress}%` }}
            />
          </div>
        )
      )}
    </section>
  );
}
