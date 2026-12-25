import { Volume2, VolumeX, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { bigButton, quietButton } from "@/components/fantasy-arena/arena-parts";
import {
  fill,
  findScene,
  matches,
  playMatch,
  resultOf,
  trustNow,
  callTonight,
  type Choices,
  type StoryRun,
} from "@/lib/arena-story/engine";
import {
  mediaKind,
  type AfterScene,
  type EndScene,
  type MatchScene,
  type PanelsScene,
  type SheetScene,
  type StoryLine,
  type TalkScene,
} from "@/lib/arena-story/pack";
import { cn } from "@/lib/utils";

import {
  Backdrop,
  Bubble,
  Face,
  storyTitle,
  tile,
  TrustPips,
  useSpoken,
  useVoice,
  VoiceButton,
  VoiceProvider,
} from "./story-parts";

export interface StoryAward {
  first: boolean;
  award?: { points: number; stamps: string[]; tiles: string[]; players: string[] };
}

export interface StoryPlayerProps {
  run: StoryRun;
  /** Media key to a link that works now. Missing files fall back to the app's own drawings. */
  urls: Record<string, string>;
  onSave: (scene: string, choices: Choices) => Promise<void>;
  onFinish: (choices: Choices, us: number, them: number) => Promise<StoryAward>;
  onClose: () => void;
  /** Buttons on the last screen. */
  endActions: (run: StoryRun) => React.ReactNode;
}

interface SceneProps<S> {
  scene: S;
  run: StoryRun;
  urls: Record<string, string>;
  choices: Choices;
  choose: (more: Choices) => void;
  next: (more?: Choices) => void;
}

/** One episode, start to finish. It keeps its own place and hands every step to `onSave`. */
export function StoryPlayer(props: StoryPlayerProps) {
  return (
    <VoiceProvider>
      <Player {...props} />
    </VoiceProvider>
  );
}

function Player({ run, urls, onSave, onFinish, onClose, endActions }: StoryPlayerProps) {
  const { t } = useTranslation("fantasy-arena");
  const { pack } = run;
  const [choices, setChoices] = useState<Choices>(run.choices);
  const [at, setAt] = useState(() =>
    run.status === "finished"
      ? findScene(pack, "after")![0]
      : run.scene && pack.scenes[run.scene]
        ? run.scene
        : pack.start,
  );
  const [unsaved, setUnsaved] = useState(false);
  const scene = pack.scenes[at]!;
  const voice = useVoice();
  const stopVoice = voice.stop;
  const top = useRef<HTMLDivElement>(null);
  const moved = useRef(false);

  // Saves run one after another, so an older place never lands on top of a newer one.
  const latest = useRef({ at, choices });
  const queue = useRef<Promise<void>>(Promise.resolve());
  const finished = useRef(run.status === "finished");
  const save = useCallback(
    (scene_: string, choices_: Choices) => {
      latest.current = { at: scene_, choices: choices_ };
      if (finished.current) return;
      queue.current = queue.current.then(async () => {
        const now = latest.current;
        if (finished.current) return;
        try {
          await onSave(now.at, now.choices);
          setUnsaved(false);
        } catch {
          setUnsaved(true);
        }
      });
    },
    [onSave],
  );
  // Back online: put the latest place where it belongs.
  useEffect(() => {
    const again = () => save(latest.current.at, latest.current.choices);
    window.addEventListener("online", again);
    return () => window.removeEventListener("online", again);
  }, [save]);

  // A new scene starts at the top, with the reader's focus on its place name.
  useEffect(() => {
    if (!moved.current) return;
    top.current?.scrollIntoView({ block: "start" });
    top.current?.focus({ preventScroll: true });
  }, [at]);

  const choose = (more: Choices) => {
    const all = { ...choices, ...more };
    setChoices(all);
    if (scene.kind === "match") save(at, all);
  };
  const next = (more?: Choices) => {
    if (scene.kind === "end") return;
    const all = { ...choices, ...more };
    stopVoice();
    moved.current = true;
    setChoices(all);
    setAt(scene.next);
    save(scene.next, all);
  };
  const finish = useCallback(
    async (all: Choices, us: number, them: number) => {
      await queue.current;
      const award = await onFinish(all, us, them);
      finished.current = true;
      setUnsaved(false);
      return award;
    },
    [onFinish],
  );

  const shared = { run, urls, choices, choose, next };
  return (
    <div className="mx-auto w-full max-w-[520px] space-y-4">
      <header
        ref={top}
        tabIndex={-1}
        className="flex scroll-mt-20 items-center gap-2.5 outline-none"
        aria-label={scene.place}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={t("story.close")}
          className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-card hover:bg-muted"
        >
          <X className="size-5" aria-hidden />
        </button>
        <p className="min-w-0 flex-1 truncate font-display text-base font-extrabold tracking-tight">
          {scene.place}
        </p>
        {run.mode === "full" && (
          <button
            type="button"
            aria-pressed={voice.auto}
            onClick={() => voice.setAuto(!voice.auto)}
            aria-label={t("story.autoVoice")}
            className={cn(
              "grid size-11 shrink-0 place-items-center rounded-[14px] bg-card hover:bg-muted",
              voice.auto && "text-[var(--arena-gold)]",
            )}
          >
            {voice.auto ? (
              <Volume2 className="size-5" aria-hidden />
            ) : (
              <VolumeX className="size-5" aria-hidden />
            )}
          </button>
        )}
        <p className="shrink-0 rounded-full bg-card px-3.5 py-2 text-[13px] font-semibold tnum">
          {t("story.sceneOf", { n: pack.order.indexOf(at) + 1, total: pack.order.length })}
        </p>
      </header>
      {unsaved && (
        <p role="status" className="rounded-2xl bg-muted px-4 py-3 text-sm">
          {t("story.unsaved")}
        </p>
      )}
      {run.mode === "full" && !voice.auto && at === pack.start && (
        <button
          type="button"
          onClick={() => voice.setAuto(true)}
          className={cn(quietButton, "min-h-[50px] w-full text-base")}
        >
          <Volume2 className="size-5" aria-hidden /> {t("story.voicesOn")}
        </button>
      )}
      <div key={at} className="arena-in">
        {scene.kind === "panels" && <Panels scene={scene} {...shared} />}
        {scene.kind === "talk" && <Talk scene={scene} {...shared} />}
        {scene.kind === "sheet" && <Sheet scene={scene} {...shared} />}
        {scene.kind === "match" && <Match scene={scene} {...shared} />}
        {scene.kind === "after" && <After scene={scene} {...shared} onFinish={finish} />}
        {scene.kind === "end" && <End scene={scene} {...shared} actions={endActions} />}
      </div>
    </div>
  );
}

/** A picture, or in the full version a short animated scene that starts muted and never loops. */
function Moving({
  line,
  urls,
  className,
}: {
  line: StoryLine;
  urls: Record<string, string>;
  className?: string;
}) {
  const { t } = useTranslation("fantasy-arena");
  const { auto } = useVoice();
  const still = useMemo(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    [],
  );
  const clip = line.clip ? urls[line.clip] : undefined;
  if (!clip) return null;
  return (
    <video
      src={clip}
      poster={line.face ? urls[line.face] : undefined}
      muted={!auto}
      autoPlay={!still}
      controls
      playsInline
      preload="metadata"
      aria-label={t("story.animated")}
      className={cn("w-full rounded-3xl bg-card", className)}
    />
  );
}

/** A clip can be sound only. That is heard, never shown as an animated scene. */
const isSound = (run: StoryRun, clip: string | undefined) =>
  mediaKind(run.pack.media[clip ?? ""]?.path ?? "") === "voice";

/* ---------- Scenes ---------- */

const link = (urls: Record<string, string>, key: string | undefined) =>
  key ? urls[key] : undefined;

function Panels({ scene, urls, next, run, choices }: SceneProps<PanelsScene>) {
  const { t } = useTranslation("fantasy-arena");
  useSpoken(...scene.panels.flatMap((p) => [link(urls, p.line?.voice), link(urls, p.voice)]));
  return (
    <div className="space-y-3">
      <h1 className={cn(storyTitle, "text-2xl")}>{run.title}</h1>
      {scene.panels.map((p, i) => (
        <section
          key={i}
          className={cn(
            "arena-in relative overflow-hidden rounded-3xl bg-card",
            p.line ? "min-h-[262px]" : p.faces ? "" : "min-h-[158px]",
          )}
          style={{ animationDelay: `${i * 200}ms` }}
        >
          {p.faces ? (
            <div className="grid grid-cols-2 gap-2 bg-background pb-12">
              {p.faces.map((f, k) => (
                <span key={k} className="block h-[62px] overflow-hidden rounded-[18px] bg-card">
                  {urls[f] && (
                    <img
                      src={urls[f]}
                      alt=""
                      decoding="async"
                      className="size-full scale-[2.1] object-cover object-[50%_30%]"
                    />
                  )}
                </span>
              ))}
            </div>
          ) : (
            <Backdrop set={p.set} shirts={shirtsOf(run)} />
          )}
          {p.line && (
            <div className="absolute inset-x-3 bottom-3">
              <Bubble
                name={p.line.name}
                text={fill(p.line.text, run.pack, choices)}
                voice={link(urls, p.line.voice)}
              />
            </div>
          )}
          {p.caption && (
            <p
              className={cn(
                "absolute rounded-xl bg-[var(--arena-gold)] px-3 py-1.5 text-[15px] font-bold text-[#2B1F00]",
                p.faces ? "bottom-1.5 left-0" : "bottom-3 left-3",
              )}
            >
              {p.caption}
            </p>
          )}
          {p.caption && link(urls, p.voice) && (
            <span className="absolute bottom-1.5 right-1.5">
              <VoiceButton src={urls[p.voice!]!} name={t("story.narrator")} />
            </span>
          )}
        </section>
      ))}
      <button type="button" className={cn(bigButton, "!w-full")} onClick={() => next()}>
        {scene.button}
      </button>
    </div>
  );
}

/** Five shirts on the hooks: the numbers of the cast, keeper first, one short. */
const shirtsOf = (run: StoryRun) => {
  const sheet = findScene(run.pack, "sheet")?.[1];
  return (sheet?.players ?? [])
    .filter((p) => p !== sheet?.start.out)
    .flatMap((p) => run.pack.cast[p]?.number ?? []);
};

function Talk({ scene, run, urls, choices, choose, next }: SceneProps<TalkScene>) {
  const { t } = useTranslation("fantasy-arena");
  const lines = scene.lines.filter((l) => matches(l.when, choices));
  const chosen = scene.choice?.options.find((o) => o.id === choices[scene.choice!.id]);
  const [n, setN] = useState(chosen ? lines.length : 0);
  const line = chosen ? chosen.reply : lines[Math.min(n, lines.length - 1)]!;
  const last = n >= lines.length - 1;
  const trust = trustNow(run, choices);
  const art = line.face ?? scene.art;
  useSpoken(link(urls, line.voice));
  return (
    <div>
      <div className="relative h-[min(46vh,400px)] min-h-[260px] overflow-hidden rounded-3xl bg-card">
        <Backdrop set={scene.set} shirts={shirtsOf(run)} />
        {line.clip && urls[line.clip] && !isSound(run, line.clip) ? (
          <Moving
            key={line.clip}
            line={line}
            urls={urls}
            className="absolute inset-0 h-full object-cover"
          />
        ) : (
          art &&
          urls[art] && (
            <img
              key={art}
              src={urls[art]}
              alt=""
              decoding="async"
              className="arena-in absolute inset-x-0 bottom-0 mx-auto h-[96%] w-auto max-w-none object-contain object-bottom"
            />
          )
        )}
      </div>
      <div className="relative -mt-10 space-y-3 px-2" aria-live="polite">
        <Bubble
          key={line.text}
          name={line.name}
          text={fill(line.text, run.pack, choices)}
          voice={link(urls, line.voice)}
        />
        {!last && !chosen && (
          <button
            type="button"
            className={cn(bigButton, "!w-full")}
            onClick={() => setN((x) => x + 1)}
          >
            {t("story.next")}
          </button>
        )}
        {last && !chosen && scene.choice && (
          <div role="group" aria-label={t("story.yourAnswer")} className="space-y-2.5">
            {scene.choice.options.map((o) => (
              <button
                key={o.id}
                type="button"
                className={cn(tile, "min-h-[62px] text-base font-semibold leading-snug")}
                onClick={() => choose({ [scene.choice!.id]: o.id })}
              >
                {o.text}
              </button>
            ))}
          </div>
        )}
        {chosen && (
          <div className="arena-in flex items-center gap-3.5 rounded-[20px] bg-card p-4">
            <Face
              src={urls[run.pack.cast[chosen.feel.player]?.face ?? ""]}
              className="size-[52px] shrink-0"
            />
            <span className="flex-1 space-y-2">
              <span className="block font-bold">{chosen.feel.text}</span>
              <TrustPips
                value={trust[chosen.feel.player] ?? 0}
                name={run.pack.cast[chosen.feel.player]?.name ?? ""}
              />
            </span>
          </div>
        )}
        {(chosen || (last && !scene.choice)) && (
          <button type="button" className={cn(bigButton, "!w-full")} onClick={() => next()}>
            {t("story.next")}
          </button>
        )}
      </div>
    </div>
  );
}

const FIVE_SPOTS = [
  { left: "50%", top: "4%" },
  { left: "19%", top: "24%" },
  { left: "81%", top: "24%" },
  { left: "50%", top: "42%" },
] as const;

function Sheet({ scene, run, urls, choices, next }: SceneProps<SheetScene>) {
  const { t } = useTranslation("fantasy-arena");
  const [out, setOut] = useState(choices.out ?? scene.start.out);
  const [captain, setCaptain] = useState(choices.captain ?? scene.start.captain);
  const cast = run.pack.cast;
  const five = scene.players.filter((p) => p !== out && p !== scene.keeper);
  const voice = link(urls, scene.voice);
  useSpoken(voice);
  const drop = (p: string) => {
    setOut(p);
    if (captain === p) setCaptain(scene.keeper);
  };
  const seat = (p: string, style: React.CSSProperties) => {
    const isCaptain = p === captain;
    return (
      <button
        key={p}
        type="button"
        style={style}
        onClick={() => setCaptain(p)}
        aria-pressed={isCaptain}
        aria-label={t("story.makeCaptain", { name: cast[p]?.name })}
        className="absolute flex w-[23%] -translate-x-1/2 flex-col items-center gap-1"
      >
        <span
          className={cn(
            "relative block aspect-[84/90] w-full overflow-hidden rounded-[18px] border-4 transition-colors duration-200",
            isCaptain ? "arena-pop border-[var(--arena-gold)]" : "border-white",
          )}
        >
          <Face src={urls[cast[p]?.face ?? ""]} className="size-full rounded-none" />
          {isCaptain && (
            <span className="absolute bottom-1 left-1 grid size-6 place-items-center rounded-full bg-[var(--arena-gold)] font-display text-xs font-black text-black">
              {t("captain.short")}
            </span>
          )}
        </span>
        <span className="rounded-[10px] bg-[#0C100D] px-2.5 py-1 text-[13px] font-bold">
          {cast[p]?.name}
        </span>
      </button>
    );
  };
  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1 space-y-1">
          <h1 className={cn(storyTitle, "text-[27px]")}>{scene.title}</h1>
          <p className="text-[15px] leading-relaxed text-muted-foreground">{scene.body}</p>
        </div>
        {voice && <VoiceButton src={voice} name={t("story.narrator")} />}
      </div>
      <div className="relative aspect-[390/440] overflow-hidden rounded-3xl bg-[#1C6B3A]">
        <svg aria-hidden="true" viewBox="0 0 390 440" className="absolute inset-0 size-full">
          <path d="M0 0h390v73H0zM0 146h390v73H0zM0 292h390v73H0z" fill="#1F7540" />
          <g fill="none" stroke="#5FA878" strokeWidth="2">
            <path d="M14 12h362v416H14zM14 220h362M110 12v56h170V12M110 428v-56h170v56" />
            <circle cx="195" cy="220" r="48" />
          </g>
        </svg>
        {five.map((p, i) => seat(p, FIVE_SPOTS[i]!))}
        {seat(scene.keeper, { left: "50%", top: "72%" })}
      </div>
      <p className="text-sm text-muted-foreground">{t("story.sheetHelp")}</p>
      <div role="radiogroup" aria-label={scene.title} className="grid grid-cols-5 gap-1.5 sm:gap-2">
        {scene.players
          .filter((p) => p !== scene.keeper)
          .map((p) => (
            <button
              key={p}
              type="button"
              role="radio"
              aria-checked={p === out}
              aria-label={cast[p]?.name}
              onClick={() => drop(p)}
              className={cn(
                "h-[68px] overflow-hidden rounded-[14px] border-2 transition-colors",
                p === out ? "border-[var(--destructive)]" : "border-transparent",
              )}
            >
              <Face
                src={urls[cast[p]?.face ?? ""]}
                className={cn("size-full rounded-none", p === out && "opacity-40 grayscale")}
              />
            </button>
          ))}
      </div>
      <p aria-live="polite" className="min-h-[44px] text-[15px] leading-snug text-muted-foreground">
        <strong className="text-white">{t("story.sitsOut", { name: cast[out]?.name })}</strong>{" "}
        {scene.notes[out]}
      </p>
      <button
        type="button"
        className={cn(bigButton, "!w-full")}
        onClick={() => next({ out, captain })}
      >
        {scene.button}
      </button>
    </div>
  );
}

const KIND_COLOR = {
  steady: "text-white",
  brave: "text-primary",
  trust: "text-[var(--arena-gold)]",
} as const;

function Match({ scene, run, urls, choices, choose, next }: SceneProps<MatchScene>) {
  const { t } = useTranslation("fantasy-arena");
  const state = playMatch(run, scene, choices);
  // How many results the member has read: a call just made is shown before the next moment.
  const [seen, setSeen] = useState(state.played.length);
  const [back, setBack] = useState(false);
  const { toggle } = useVoice();
  const shown = state.played[seen] ?? null;
  const moment = shown?.moment ?? state.now;
  const before = state.played[seen - 1];
  const score = shown ?? before ?? { us: 0, them: 0 };
  const five = scene.moments.filter((m) => !m.last);
  const index = shown ? seen : state.now ? state.played.length : seen;
  const result = shown ? (shown.good ? shown.call.yes : shown.call.no) : null;
  const heading = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  const step = `${seen}-${shown ? "after" : "ask"}`;
  useEffect(() => {
    if (first.current) first.current = false;
    else heading.current?.focus({ preventScroll: true });
  }, [step]);
  const say = (text: string) => fill(text, run.pack, choices, score);
  const voice = link(urls, result ? result.after.voice : moment?.voice);
  useSpoken(voice);
  return (
    <div>
      <div className="relative h-[250px] overflow-hidden rounded-3xl">
        <Backdrop set="pitch" />
        <div className="absolute inset-x-3.5 top-3 flex items-center justify-between rounded-[18px] bg-[#0C100D] px-3.5 py-2">
          <span className="text-[15px] font-bold">{scene.us}</span>
          <span
            key={`${score.us}-${score.them}`}
            className="arena-pop font-display text-3xl font-black tracking-tight tnum"
            aria-label={t("story.score", { us: score.us, them: score.them })}
          >
            {score.us} – {score.them}
          </span>
          <span className="flex items-center gap-2 text-[15px] font-bold">
            {scene.them.name}
            {scene.them.crest && urls[scene.them.crest] && (
              <img src={urls[scene.them.crest]} alt="" className="h-9 rounded-lg" />
            )}
          </span>
        </div>
      </div>
      <div className="relative -mt-5 space-y-3.5 rounded-t-3xl bg-background px-1 pt-5">
        <div className="flex items-center gap-3">
          <span className="whitespace-nowrap text-sm font-semibold text-muted-foreground tnum">
            {moment ? t("story.minute", { minute: moment.minute }) : t("story.fullTime")}
          </span>
          <span
            role="img"
            aria-label={
              moment?.last
                ? t("story.lastCall")
                : t("story.momentOf", { n: Math.min(index + 1, 5), total: five.length })
            }
            className="flex flex-1 gap-1.5"
          >
            {five.map((m, i) => (
              <span
                key={m.id}
                className={cn(
                  "h-1.5 flex-1 rounded-full",
                  i < index
                    ? "bg-primary"
                    : i === index
                      ? "bg-[var(--arena-gold)]"
                      : "bg-[#2C362F]",
                )}
              />
            ))}
          </span>
          {voice && <VoiceButton src={voice} name={t("story.commentator")} />}
        </div>
        <div aria-live="polite" className="space-y-1.5">
          {moment?.last && !shown && (
            <p className="text-sm font-bold text-[var(--arena-gold)]">{t("story.lastCall")}</p>
          )}
          <h1
            ref={heading}
            tabIndex={-1}
            className={cn(storyTitle, "text-[25px] font-extrabold outline-none")}
          >
            {say(result?.title ?? moment?.title ?? t("story.fullTime"))}
          </h1>
          <p className="text-base leading-relaxed text-[#D5DDD7]">
            {say(result?.body ?? moment?.body ?? "")}
          </p>
        </div>
        {!shown && state.now && (
          <div role="group" aria-label={t("story.yourCall")} className="space-y-2.5">
            {state.now.calls.map((c) => {
              const call = callTonight(c, choices);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => choose({ [state.now!.id]: c.id })}
                  className={cn(tile, "flex min-h-[70px] items-center justify-between gap-3")}
                >
                  <span className="space-y-0.5">
                    <span className="block text-[17px] font-bold leading-snug">
                      {say(call.name)}
                    </span>
                    <span className="block text-sm text-muted-foreground">{say(call.hint)}</span>
                  </span>
                  <span
                    className={cn(
                      "shrink-0 rounded-full bg-card px-3 py-1.5 text-[13px] font-bold",
                      KIND_COLOR[call.kind],
                    )}
                  >
                    {t(`story.kind.${call.kind}`)}
                  </span>
                </button>
              );
            })}
          </div>
        )}
        {shown && result && (
          <div className="arena-in space-y-3">
            {back ? (
              <Moving line={result.after} urls={urls} />
            ) : (
              <div className="flex items-center gap-3.5 rounded-[20px] bg-card p-3.5">
                {result.after.face && (
                  <Face src={urls[result.after.face]} className="size-[86px] shrink-0" />
                )}
                <p className="flex-1 leading-snug">{say(result.after.text)}</p>
              </div>
            )}
            {result.after.clip && urls[result.after.clip] && !back && (
              <button
                type="button"
                className={cn(quietButton, "min-h-[50px] w-full text-base")}
                onClick={() =>
                  isSound(run, result.after.clip)
                    ? toggle(urls[result.after.clip!]!)
                    : setBack(true)
                }
              >
                {t(isSound(run, result.after.clip) ? "story.hearBack" : "story.watchBack")}
              </button>
            )}
            <button
              type="button"
              className={cn(bigButton, "!w-full")}
              onClick={() => {
                setBack(false);
                if (!state.now && seen + 1 >= state.played.length) next();
                else setSeen(seen + 1);
              }}
            >
              {!state.now && seen + 1 >= state.played.length
                ? t("story.fullTime")
                : t("story.nextMoment")}
            </button>
          </div>
        )}
        {!moment && (
          <button type="button" className={cn(bigButton, "!w-full")} onClick={() => next()}>
            {t("story.next")}
          </button>
        )}
      </div>
    </div>
  );
}

function After({
  scene,
  run,
  urls,
  choices,
  next,
  onFinish,
}: SceneProps<AfterScene> & {
  onFinish: (choices: Choices, us: number, them: number) => Promise<StoryAward>;
}) {
  const { t } = useTranslation("fantasy-arena");
  const state = resultOf(run, choices);
  const us = state?.us ?? 0;
  const them = state?.them ?? 0;
  const result = us > them ? "win" : "loss";
  const [award, setAward] = useState<StoryAward | null>(null);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  // Kept once per try, so the rewards of a first finish are never lost to a second render.
  const sent = useRef<{ tries: number; award: Promise<StoryAward> } | null>(null);
  useEffect(() => {
    let live = true;
    setFailed(false);
    if (sent.current?.tries !== tries) sent.current = { tries, award: onFinish(choices, us, them) };
    sent.current.award.then((a) => live && setAward(a)).catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
    // The choices are final once the match is over: only a retry sends again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tries]);
  const sheet = findScene(run.pack, "sheet")?.[1];
  const answers = Object.values(run.pack.scenes).flatMap((s) => {
    const o = s.kind === "talk" && s.choice?.options.find((x) => x.id === choices[s.choice!.id]);
    return o ? [o] : [];
  });
  const lines = scene.lines.filter((l) => matches(l.when, choices, result));
  useSpoken(...lines.map((l) => link(urls, l.voice)));
  const dot = (good: boolean) => (
    <span
      aria-hidden="true"
      className={cn("size-3 shrink-0 rounded-full", good ? "bg-primary" : "bg-[#FF9B7A]")}
    />
  );
  return (
    <div>
      <div className="relative h-[290px] overflow-hidden rounded-3xl bg-card">
        <Backdrop set={scene.set} />
        {scene.art && urls[scene.art] && (
          <img
            src={urls[scene.art]}
            alt=""
            className="absolute -right-[18%] bottom-0 h-[92%] w-auto max-w-none object-contain object-bottom"
          />
        )}
        <div className="absolute bottom-9 left-5 space-y-0.5">
          <p className="text-[15px] font-semibold text-[var(--arena-gold)]">
            {t("story.fullTime")}
          </p>
          <p
            className="font-display text-[74px] font-black leading-[.95] tracking-[-0.055em] tnum"
            aria-label={t("story.score", { us, them })}
          >
            {us} – {them}
          </p>
          <h1 className="text-[15px] font-semibold">{scene.title[result]}</h1>
        </div>
      </div>
      <div className="relative -mt-5 space-y-3 rounded-t-3xl bg-background px-1 pt-5">
        {lines.map((l) => (
          <Bubble
            key={l.text}
            name={l.name}
            text={fill(l.text, run.pack, choices, state)}
            voice={link(urls, l.voice)}
          />
        ))}
        <ul className="space-y-2.5 rounded-[20px] bg-card px-4 py-3.5">
          {answers.map((o) => (
            <li key={o.id} className="flex items-center gap-3">
              {dot(!Object.values(o.trust ?? {}).some((n) => n < 0))}
              <span className="flex-1 text-[15px] font-semibold">{o.feel.text}</span>
              <span className="text-sm text-muted-foreground">{t("story.yourAnswer")}</span>
            </li>
          ))}
          {sheet && (
            <li className="flex items-center gap-3">
              {dot(false)}
              <span className="flex-1 text-[15px] font-semibold">
                {t("story.watched", { name: run.pack.cast[choices.out ?? ""]?.name })}
              </span>
              <span className="text-sm text-muted-foreground">{t("story.youLeftOut")}</span>
            </li>
          )}
          <li className="flex items-center gap-3">
            {dot((state?.good ?? 0) * 2 >= (state?.played.length ?? 0))}
            <span className="flex-1 text-[15px] font-semibold">
              {t("story.cameOff", { count: state?.good ?? 0 })}
            </span>
            <span className="text-sm text-muted-foreground">
              {t("story.ofCalls", { total: state?.played.length ?? 0 })}
            </span>
          </li>
        </ul>
        {!award && !failed && (
          <p role="status" className="arena-pulse rounded-[20px] bg-card p-4 text-center text-sm">
            {t("story.keeping")}
          </p>
        )}
        {failed && (
          <div role="alert" className="space-y-3 rounded-[20px] bg-card p-4 text-center">
            <p className="text-[15px]">{t("story.notKept")}</p>
            <button type="button" className={quietButton} onClick={() => setTries((n) => n + 1)}>
              {t("states.retry")}
            </button>
          </div>
        )}
        {award?.first && award.award && <Rewards award={award.award} />}
        {award && !award.first && (
          <p className="rounded-[20px] bg-card p-4 text-center text-[15px]">
            {t("story.alreadyKept")}
          </p>
        )}
        <button
          type="button"
          disabled={!award}
          className={cn(bigButton, "!w-full")}
          onClick={() => next()}
        >
          {scene.button}
        </button>
      </div>
    </div>
  );
}

function Rewards({ award }: { award: NonNullable<StoryAward["award"]> }) {
  const { t } = useTranslation("fantasy-arena");
  return (
    <div className="grid grid-cols-2 gap-2.5">
      {award.stamps.map((s) => (
        <div
          key={s}
          className="arena-pop flex flex-col items-center gap-1.5 rounded-[20px] bg-card p-3 text-center text-sm font-bold"
        >
          <img src={`/fantasy/badge-${s}.webp`} alt="" className="h-[78px] rounded-xl" />
          {t("story.stamp", { name: t(`story.stamps.${s}`) })}
        </div>
      ))}
      {award.tiles.map((n) => (
        <div
          key={n}
          className="arena-pop flex flex-col items-center justify-end gap-1.5 rounded-[20px] bg-card p-3 text-center text-sm font-bold"
        >
          <WallTile n={n} className="h-[78px] w-[92px]" />
          {t("story.tile", { n, total: WALL_TILES })}
        </div>
      ))}
      <p className="arena-in col-span-2 rounded-[20px] bg-card px-4 py-3.5 text-[15px] font-semibold">
        {t("story.pointsEarned", { points: award.points })}
      </p>
    </div>
  );
}

export const WALL_TILES = 12;
export function WallTile({ n, className }: { n: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid place-items-center rounded-xl border-2 border-[var(--arena-gold)] bg-[#1F6B3A] font-display text-2xl font-black text-[var(--arena-gold)]",
        className,
      )}
    >
      {n}
    </span>
  );
}

function End({
  scene,
  run,
  urls,
  choices,
  actions,
}: SceneProps<EndScene> & { actions: StoryPlayerProps["endActions"] }) {
  const { t } = useTranslation("fantasy-arena");
  const voice = link(urls, scene.voice);
  useSpoken(voice);
  const cast = run.pack.cast;
  const sheet = findScene(run.pack, "sheet")?.[1];
  const rows: (readonly [string, number | undefined])[] =
    scene.note?.rows === "sheet"
      ? (sheet?.players ?? [])
          .filter((p) => p !== choices.out)
          .map((p) => [cast[p]?.name ?? "", cast[p]?.number] as const)
      : (scene.note?.rows ?? []).map((r) => [r, undefined] as const);
  return (
    <div className="relative overflow-hidden rounded-3xl bg-[#07100A] px-4 pb-5 pt-6 text-center">
      <div className="flex items-center gap-3">
        <p className="flex-1 font-semibold leading-relaxed">{scene.intro}</p>
        {voice && <VoiceButton src={voice} name={t("story.narrator")} />}
      </div>
      {scene.note && (
        <div className="arena-in relative mx-auto my-7 w-[262px] -rotate-[3.5deg] rounded-md bg-[#F4F1E4] px-6 pb-5 pt-6 text-left text-[#14110A]">
          <span
            aria-hidden="true"
            className="absolute -top-3 left-1/2 h-6 w-[84px] -translate-x-1/2 rounded-[3px] bg-[var(--arena-gold)] opacity-85"
          />
          <p className="pb-2 font-display text-[25px] font-black tracking-tight">
            {scene.note.title}
          </p>
          <ul>
            {rows.map(([name, number]) => (
              <li
                key={name}
                className="flex justify-between border-t border-[#C9C3AC] py-1.5 text-lg font-semibold"
              >
                <span>{name}</span>
                <span className="tnum">{number}</span>
              </li>
            ))}
          </ul>
          {scene.note.stamp && (
            <p className="border-t border-[#C9C3AC] pt-2 text-sm font-bold text-[#9B1C12]">
              {scene.note.stamp}
            </p>
          )}
        </div>
      )}
      <div className="arena-in space-y-2" style={{ animationDelay: ".7s" }}>
        <h1 className={cn(storyTitle, "text-3xl")}>{scene.title}</h1>
        <p className="text-lg font-semibold leading-relaxed text-[var(--arena-gold)]">
          {scene.body}
        </p>
      </div>
      {scene.next && (
        <div className="mt-6 flex items-center gap-3.5 rounded-[22px] bg-card p-3.5 text-left">
          {scene.next.face && <Face src={urls[scene.next.face]} className="size-14 shrink-0" />}
          <p>
            <span className="block text-sm text-muted-foreground">{scene.next.label}</span>
            <span className="block font-display text-lg font-extrabold tracking-tight">
              {scene.next.title}
            </span>
          </p>
        </div>
      )}
      <div className="mt-4 space-y-2.5">{actions({ ...run, choices, status: "finished" })}</div>
    </div>
  );
}
