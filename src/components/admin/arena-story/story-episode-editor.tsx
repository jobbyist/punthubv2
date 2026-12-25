import { ArrowLeft, Check, Play, Square } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import "@/components/fantasy-arena/arena.css";
import { bigButton } from "@/components/fantasy-arena/arena-parts";
import { StoryPlayer } from "@/components/fantasy-arena/story/story-player";
import { HELPLINE_DISPLAY } from "@/components/rg-notice";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { drawPages, pageText } from "@/lib/arena-story/comic";
import type { StoryRun } from "@/lib/arena-story/engine";
import { checkPack, type StoryPack } from "@/lib/arena-story/pack";
import {
  addTalk,
  blankPack,
  exampleChoices,
  freeId,
  getAt,
  mediaKind,
  removeScene,
  setAt,
  spoken,
  tidy,
  type MediaKind,
  type Path,
} from "@/lib/arena-story/studio";
import { arenaRpc } from "@/lib/fantasy-access";
import { cn } from "@/lib/utils";

import { StoryFields, UploadButton, type StoryFieldsContext } from "./story-fields";
import { useStoryFiles } from "./use-story-files";

export interface StudioEpisode {
  id: string;
  number: number;
  title: string;
  status: "draft" | "live";
  release_at: string | null;
  version: number | null;
  draft_at: string | null;
  versions: { version: number; at: string }[];
  started: number;
  finished: number;
  full: number;
}

const VIEWS = {
  scenes: "Script and choices",
  voices: "Voices",
  comic: "Comic book",
  details: "Players and rewards",
  play: "Play it",
} as const;
type View = keyof typeof VIEWS;

const problemsOf = (pack: StoryPack): string[] => {
  try {
    return checkPack(tidy(pack));
  } catch {
    return ["This file is not a complete episode."];
  }
};

/** Admin > Fantasy Arena > one episode: every word, choice, voice and comic page, and a way to play it first. */
export function StoryEpisodeEditor({
  season,
  episode,
  others,
  onClose,
}: {
  season: number;
  episode: StudioEpisode;
  /** Episodes a new one can start from. */
  others: StudioEpisode[];
  onClose: () => void;
}) {
  const [pack, setPack] = useState<StoryPack | null | undefined>(undefined);
  const [saved, setSaved] = useState<StoryPack | null>(null);
  const [draft, setDraft] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<View>("scenes");

  useEffect(() => {
    let live = true;
    arenaRpc<{ pack: StoryPack | null; draft: boolean }>("fantasy_admin_story_pack", {
      p_episode: episode.id,
    })
      .then((r) => {
        if (!live) return;
        setPack(r.pack);
        setSaved(r.pack);
        setDraft(r.draft);
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [episode.id]);

  const dirty = pack !== saved;
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const files = useStoryFiles(
    Object.values(pack?.media ?? {}).map((m) => m.path),
    `s${season}e${episode.number}`,
  );
  const urls = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(pack?.media ?? {}).flatMap(([k, m]) =>
          files.links[m.path] ? [[k, files.links[m.path]!]] : [],
        ),
      ),
    [pack?.media, files.links],
  );
  const problems = useMemo(() => (pack ? problemsOf(pack) : []), [pack]);

  async function save(next: StoryPack): Promise<boolean> {
    setBusy(true);
    try {
      const clean = tidy(next);
      await arenaRpc("fantasy_admin_story_draft", { p_episode: episode.id, p_pack: clean });
      setPack(clean);
      setSaved(clean);
      setDraft(true);
      return true;
    } catch {
      toast.error("Could not save. Confirm your two-factor sign-in and try again.");
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function publish() {
    if (!pack || problems.length) return;
    const open = episode.status === "live";
    if (
      !window.confirm(
        open
          ? "Put these changes live? Anyone starting from now on plays them. People halfway through keep the version they started."
          : "Publish this version? Members still can't see the episode until you open it.",
      )
    )
      return;
    if ((dirty || !draft) && !(await save(pack))) return;
    setBusy(true);
    try {
      const v = await arenaRpc<number>("fantasy_admin_story_publish", { p_episode: episode.id });
      toast.success(`Version ${v} is ready.`);
      onClose();
    } catch {
      toast.error("Could not publish. Confirm your two-factor sign-in and try again.");
    } finally {
      setBusy(false);
    }
  }
  async function discard() {
    if (!window.confirm("Throw away the changes you haven't published? This can't be undone."))
      return;
    setBusy(true);
    try {
      await arenaRpc("fantasy_admin_story_draft", { p_episode: episode.id, p_pack: null });
      onClose();
    } catch {
      toast.error("That did not work. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  function close() {
    if (dirty && !window.confirm("Leave without saving? Your last changes will be lost.")) return;
    onClose();
  }
  async function load(file: File) {
    try {
      const next = JSON.parse(await file.text()) as StoryPack;
      if (!next || typeof next.scenes !== "object" || !Array.isArray(next.order) || !next.cast)
        throw 0;
      setPack({ ...next, media: next.media ?? {} });
      toast.success("Script loaded. Look it over, then save.");
    } catch {
      toast.error("That file is not an episode script.");
    }
  }
  function download() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(pack, null, 2)], { type: "application/json" }),
    );
    a.download = `season-${season}-episode-${episode.number}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  }
  async function copyFrom(id: string) {
    try {
      const r = await arenaRpc<{ pack: StoryPack | null }>("fantasy_admin_story_pack", {
        p_episode: id,
      });
      if (r.pack) setPack(r.pack);
      else toast.error("That episode has no script yet.");
    } catch {
      toast.error("Could not open that episode.");
    }
  }

  const back = (
    <Button variant="outline" size="sm" onClick={close}>
      <ArrowLeft className="size-4" aria-hidden /> All episodes
    </Button>
  );
  const loadButton = (
    <label className="inline-flex min-h-9 cursor-pointer items-center rounded-xl border border-input px-3 text-sm font-medium focus-within:ring-2 focus-within:ring-ring hover:bg-muted">
      Load a script file
      <input
        type="file"
        accept="application/json,.json"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void load(file);
        }}
      />
    </label>
  );
  if (failed)
    return (
      <div className="space-y-3">
        {back}
        <p role="alert" className="text-sm text-destructive">
          Could not open this episode. Confirm your two-factor sign-in and refresh.
        </p>
      </div>
    );
  if (pack === undefined) return <div className="puntr-shimmer h-64 rounded-xl" aria-hidden />;
  if (pack === null)
    return (
      <div className="space-y-4">
        {back}
        <h4 className="text-lg font-bold">
          Episode {episode.number}: {episode.title}
        </h4>
        <p className="text-sm text-muted-foreground">
          There is no script yet. How do you want to start?
        </p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => setPack(blankPack())}>
            Start from a blank episode
          </Button>
          {others
            .filter((o) => o.version || o.draft_at)
            .map((o) => (
              <Button key={o.id} size="sm" variant="outline" onClick={() => void copyFrom(o.id)}>
                Copy episode {o.number}
              </Button>
            ))}
          {loadButton}
        </div>
      </div>
    );

  const change = (next: unknown) => setPack(next as StoryPack);
  /** The full version's files are voices, animated scenes and pictures only the comic uses. */
  const upload = async (file: File, kind: MediaKind, path: Path) => {
    const at = await files.send(file, kind);
    if (!at) return;
    setPack((p) => {
      if (!p) return p;
      const key = freeId(
        at
          .split("/")
          .pop()!
          .replace(/-[a-z0-9]+\.[a-z0-9]+$/, "")
          .replace(/-/g, "_"),
        Object.keys(p.media),
      );
      const media = {
        ...p.media,
        [key]: { path: at, ...(kind !== "picture" ? { full: true as const } : {}) },
      };
      return setAt({ ...p, media }, path, key);
    });
  };
  const ctx: StoryFieldsContext = {
    root: pack,
    change,
    upload,
    files: Object.entries(pack.media).map(([key, m]) => ({ key, kind: mediaKind(m.path) })),
    players: Object.fromEntries(Object.entries(pack.cast).map(([k, p]) => [k, p.name])),
    scenes: Object.fromEntries(
      pack.order.map((s, i) => [s, `Scene ${i + 1}: ${pack.scenes[s]?.place || "last scene"}`]),
    ),
    choices: choiceList(pack),
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {back}
        <div className="flex flex-wrap gap-2">
          {loadButton}
          <Button size="sm" variant="outline" onClick={download}>
            Download the script
          </Button>
        </div>
      </div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h4 className="text-lg font-bold">
            Episode {episode.number}: {episode.title}
          </h4>
          <p className="mt-1 text-xs text-muted-foreground">
            {dirty
              ? "You have changes that are not saved."
              : draft
                ? "Your changes are saved. Members don't see them until you publish."
                : `This is version ${episode.version}, the one members play.`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {draft && (
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => void discard()}>
              Throw changes away
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            disabled={busy || !dirty}
            onClick={() => void save(pack).then((ok) => ok && toast.success("Saved."))}
          >
            Save
          </Button>
          <Button
            size="sm"
            disabled={busy || problems.length > 0 || (!dirty && !draft)}
            onClick={() => void publish()}
          >
            Publish this version
          </Button>
        </div>
      </div>
      {problems.length > 0 ? (
        <details className="rounded-xl bg-muted/60 p-3 text-sm">
          <summary className="cursor-pointer font-semibold">
            {problems.length} {problems.length === 1 ? "thing" : "things"} to fix before you publish
          </summary>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </details>
      ) : (
        <p className="flex items-center gap-1.5 text-sm font-medium text-success">
          <Check className="size-4" aria-hidden /> Every part of this episode fits together.
        </p>
      )}
      <div role="group" aria-label="Part of the episode" className="flex flex-wrap gap-2">
        {(Object.keys(VIEWS) as View[]).map((v) => (
          <Button
            key={v}
            size="sm"
            variant={view === v ? "default" : "outline"}
            aria-pressed={view === v}
            onClick={() => setView(v)}
          >
            {VIEWS[v]}
          </Button>
        ))}
      </div>
      {view === "scenes" && <Scenes pack={pack} ctx={ctx} setPack={setPack} />}
      {view === "voices" && <Voices pack={pack} urls={urls} ctx={ctx} />}
      {view === "comic" && <Comic pack={pack} episode={episode} urls={urls} ctx={ctx} />}
      {view === "details" && (
        <div className="space-y-3">
          {(["cast", "trust", "award"] as const).map((k) => (
            <fieldset key={k} className="rounded-xl border border-border p-3">
              <legend className="px-1 text-sm font-semibold">
                {k === "cast"
                  ? "Players"
                  : k === "trust"
                    ? "Trust at the start, 0 to 4"
                    : "What finishing gives"}
              </legend>
              <StoryFields path={[k]} ctx={ctx} />
            </fieldset>
          ))}
        </div>
      )}
      {view === "play" && <PlayIt pack={pack} episode={episode} urls={urls} problems={problems} />}
    </div>
  );
}

function choiceList(pack: StoryPack): Record<string, string[]> {
  return Object.fromEntries(
    Object.values(pack.scenes).flatMap((s): [string, string[]][] => {
      if (s.kind === "talk" && s.choice) return [[s.choice.id, s.choice.options.map((o) => o.id)]];
      if (s.kind === "sheet")
        return [
          ["out", s.players.filter((p) => p !== s.keeper)],
          ["captain", s.players],
        ];
      if (s.kind === "match") return s.moments.map((m) => [m.id, m.calls.map((c) => c.id)]);
      return [];
    }),
  );
}

const KINDS = {
  panels: "Opening pictures",
  talk: "Conversation",
  sheet: "Team sheet",
  match: "Match",
  after: "After the match",
  end: "Last scene",
} as const;

function Scenes({
  pack,
  ctx,
  setPack,
}: {
  pack: StoryPack;
  ctx: StoryFieldsContext;
  setPack: (p: StoryPack) => void;
}) {
  return (
    <ol className="space-y-3">
      {pack.order.map((id, i) => {
        const s = pack.scenes[id];
        if (!s) return null;
        const extra = s.kind === "talk" || (s.kind === "panels" && pack.start !== id);
        return (
          <li key={id} className="rounded-xl border border-border">
            <details>
              <summary className="min-h-12 cursor-pointer content-center px-4 text-sm font-semibold">
                Scene {i + 1}. {KINDS[s.kind]}
                {s.place && <span className="font-normal text-muted-foreground"> {s.place}</span>}
              </summary>
              <div className="space-y-3 border-t border-border p-4">
                <StoryFields path={["scenes", id]} ctx={ctx} hide={["kind"]} />
                <div className="flex flex-wrap gap-2">
                  {s.kind !== "end" && (
                    <Button size="sm" variant="outline" onClick={() => setPack(addTalk(pack, id))}>
                      Add a conversation after this
                    </Button>
                  )}
                  {extra && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        window.confirm("Take this scene out?") && setPack(removeScene(pack, id))
                      }
                    >
                      Take this scene out
                    </Button>
                  )}
                </div>
              </div>
            </details>
          </li>
        );
      })}
    </ol>
  );
}

/** Every spoken line with its voice: hear it, send a new one, see what is still missing. */
function Voices({
  pack,
  urls,
  ctx,
}: {
  pack: StoryPack;
  urls: Record<string, string>;
  ctx: StoryFieldsContext;
}) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  useEffect(() => () => audio.current?.pause(), []);
  const lines = spoken(pack);
  const named = lines.filter((l) => l.line.name || l.line.voice);
  const missing = named.filter((l) => !l.line.voice).length;
  function hear(key: string) {
    audio.current?.pause();
    if (playing === key || !urls[key]) return setPlaying(null);
    const a = new Audio(urls[key]);
    audio.current = a;
    a.onended = () => setPlaying(null);
    setPlaying(key);
    a.play().catch(() => {
      setPlaying(null);
      toast.error("That sound did not play.");
    });
  }
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        {missing
          ? `${missing} of ${named.length} spoken lines have no voice yet. They still show as text.`
          : "Every spoken line has a voice."}{" "}
        Voices play in the full version only.
      </p>
      <ul className="divide-y divide-border rounded-xl border border-border">
        {named.map(({ path, scene, line }) => (
          <li key={path.join(".")} className="flex items-center gap-3 p-3">
            <button
              type="button"
              disabled={!line.voice || !urls[line.voice]}
              aria-label={playing === line.voice ? "Stop" : `Hear ${line.name ?? "this line"}`}
              className="grid size-11 shrink-0 place-items-center rounded-xl bg-muted hover:bg-muted/70 disabled:opacity-30"
              onClick={() => hear(line.voice!)}
            >
              {line.voice && playing === line.voice ? (
                <Square className="size-4" aria-hidden />
              ) : (
                <Play className="size-4" aria-hidden />
              )}
            </button>
            <p className="min-w-0 flex-1 text-sm">
              <strong>{line.name ?? "Narrator"}</strong>{" "}
              <span className="text-xs text-muted-foreground">{scene}</span>
              <br />
              {line.text}
            </p>
            {!line.voice && <Badge variant="secondary">No voice</Badge>}
            <UploadButton
              kind="voice"
              label={`Send a voice for: ${line.text}`}
              onFile={(file) => ctx.upload(file, "voice", [...path, "voice"])}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

const previewRun = (
  pack: StoryPack,
  episode: StudioEpisode,
  more: Partial<StoryRun>,
): StoryRun => ({
  id: "preview",
  episode_id: episode.id,
  number: episode.number,
  title: episode.title,
  mode: "full",
  seed: 1,
  status: "playing",
  scene: null,
  choices: {},
  result: null,
  pack,
  steps: {},
  save: null,
  ...more,
});

function Comic({
  pack,
  episode,
  urls,
  ctx,
}: {
  pack: StoryPack;
  episode: StudioEpisode;
  urls: Record<string, string>;
  ctx: StoryFieldsContext;
}) {
  const [pages, setPages] = useState<{ canvas: HTMLCanvasElement; text: string }[]>([]);
  const [busy, setBusy] = useState(false);
  async function draw() {
    setBusy(true);
    try {
      const run = previewRun(pack, episode, { status: "finished", choices: exampleChoices(pack) });
      const made = await drawPages(
        run,
        urls,
        {
          brand: "Fantasy Arena",
          footer: `${episode.title}, episode ${episode.number}`,
          legal: `18+ | Play responsibly | ${HELPLINE_DISPLAY}`,
          invented: "All clubs, players and stories are invented.",
        },
        false,
      );
      setPages(made.map((canvas, i) => ({ canvas, text: pageText(run, i) })));
    } catch (e) {
      console.error("comic preview failed", e);
      toast.error("The comic could not be drawn. Check the list of things to fix.");
    } finally {
      setBusy(false);
    }
  }
  if (!pack.comic)
    return (
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">This episode has no comic book yet.</p>
        <Button
          size="sm"
          onClick={() =>
            ctx.change({
              ...pack,
              comic: {
                cover: { title: ["First", "Second"], line: "A line for the cover.", art: [] },
                pages: [[{ x: 40, y: 40, w: 714, h: 500, set: "tunnel" }]],
              },
            })
          }
        >
          Start a comic book
        </Button>
      </div>
    );
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button size="sm" disabled={busy} onClick={() => void draw()}>
          {pages.length ? "Draw it again" : "Show the pages"}
        </Button>
        <p className="text-xs text-muted-foreground">
          Drawn as someone who made every right call. A page is 794 wide and 1123 high.
        </p>
      </div>
      {pages.length > 0 && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {pages.map((p, i) => (
            <ComicPage key={i} canvas={p.canvas} label={p.text} />
          ))}
        </div>
      )}
      <StoryFields path={["comic"]} ctx={ctx} />
      <Button
        size="sm"
        variant="ghost"
        onClick={() => {
          if (window.confirm("Take the comic book out of this episode?"))
            ctx.change(setAt(pack, ["comic"], undefined));
        }}
      >
        Take the comic book out
      </Button>
    </div>
  );
}
function ComicPage({ canvas, label }: { canvas: HTMLCanvasElement; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    canvas.className = "h-auto w-full rounded-xl";
    ref.current?.replaceChildren(canvas);
  }, [canvas]);
  return <div ref={ref} role="img" aria-label={label} />;
}

/** The episode as a member sees it, from the words on screen now. Nothing is saved, charged or given. */
function PlayIt({
  pack,
  episode,
  urls,
  problems,
}: {
  pack: StoryPack;
  episode: StudioEpisode;
  urls: Record<string, string>;
  problems: string[];
}) {
  const [mode, setMode] = useState<"free" | "full">("full");
  const [go, setGo] = useState(1);
  const run = useMemo(
    () => previewRun(tidy(pack), episode, { mode, seed: go * 7919 }),
    [pack, episode, mode, go],
  );
  if (problems.length)
    return (
      <p className="text-sm text-muted-foreground">Fix the list above first, then play it here.</p>
    );
  const shown =
    mode === "full"
      ? urls
      : Object.fromEntries(Object.entries(urls).filter(([k]) => !pack.media[k]?.full));
  return (
    <div className="space-y-3">
      <div role="group" aria-label="Version" className="flex flex-wrap gap-2">
        {(["full", "free"] as const).map((m) => (
          <Button
            key={m}
            size="sm"
            variant={mode === m ? "default" : "outline"}
            aria-pressed={mode === m}
            onClick={() => setMode(m)}
          >
            {m === "full" ? "Full version" : "Free version"}
          </Button>
        ))}
      </div>
      <div className="stage arena mx-auto max-w-[430px] overflow-hidden rounded-[28px] p-4">
        <StoryPlayer
          key={`${mode}-${go}`}
          run={run}
          urls={shown}
          onSave={() => Promise.resolve()}
          onFinish={() => Promise.resolve({ first: true, award: pack.award })}
          onClose={() => setGo((n) => n + 1)}
          endActions={() => (
            <button
              type="button"
              className={cn(bigButton, "!w-full")}
              onClick={() => setGo((n) => n + 1)}
            >
              Play again
            </button>
          )}
        />
      </div>
    </div>
  );
}
