import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAsync } from "@/hooks/use-async";
import { mediaKind, setAt, freeId, type MediaKind, type Path } from "@/lib/arena-story/studio";
import { studioFiles, studioRemove } from "@/lib/arena-story/studio.functions";
import { arenaRpc } from "@/lib/fantasy-access";
import { formatTime } from "@/lib/format";

import { StoryEpisodeEditor, type StudioEpisode } from "./story-episode-editor";
import { StoryFields, type StoryFieldsContext } from "./story-fields";
import { useStoryFiles } from "./use-story-files";

type SeasonStatus = "draft" | "live" | "vault";
interface SeasonContent {
  intro?: string;
  next?: { title: string; label?: string } | null;
  media?: Record<string, string>;
  squad?: unknown[];
}
interface StudioSeason {
  number: number;
  title: string;
  status: SeasonStatus;
  content: SeasonContent;
  episodes: StudioEpisode[];
}
export interface StudioPrices {
  episode: number;
  faceoff: number;
  free_entries: number;
  open_limit: number;
}
export interface Studio {
  seasons: StudioSeason[];
  prices: StudioPrices;
}

export const PILOT_ERRORS: Record<string, string> = {
  not_admin: "Confirm your two-factor sign-in and try again.",
  story_bad_season: "Give the season a number and a name.",
  story_bad_episode: "Give the episode a number and a name.",
  story_number_taken: "There is already an episode with that number.",
  story_in_use: "Members have played this, so it can't be deleted. Close it instead.",
  story_no_version: "Publish a version of the script first.",
  pilot_bad_price: "Check the numbers: prices start at 1 credit.",
  pilot_no_refund: "That payment has already been given back.",
  reason_length: "Write at least 5 characters. The member sees what you write.",
  faceoff_gone: "That match is already cancelled or was never played.",
  member_not_found: "No member has that username.",
  member_not_eligible: "That member can't use Fantasy Arena now.",
};
export const pilotProblem = (e: unknown) =>
  PILOT_ERRORS[(e as { message?: string })?.message ?? ""] ??
  "That did not work. Please try again.";

export const when = (iso: string) =>
  `${new Date(iso).toLocaleDateString("en-ZA", { timeZone: "Africa/Johannesburg", weekday: "short", day: "numeric", month: "short" })}, ${formatTime(iso)}`;
/** The date field works in South African time, whatever the admin's own clock says. */
const toField = (iso: string | null) =>
  iso ? new Date(Date.parse(iso) + 2 * 3_600_000).toISOString().slice(0, 16) : "";
const fromField = (local: string) => (local ? new Date(`${local}:00+02:00`).toISOString() : null);

const SEASON_STATUS: Record<SeasonStatus, string> = {
  draft: "Not open",
  live: "Open",
  vault: "Closed",
};
const field =
  "mt-1 block h-11 w-full rounded-xl border border-input bg-background px-3 text-sm font-normal";

function state(e: StudioEpisode): { label: string; on: boolean } {
  if (e.status === "draft") return { label: "Not open", on: false };
  if (e.release_at && Date.parse(e.release_at) > Date.now())
    return { label: `Opens ${when(e.release_at)}`, on: false };
  return { label: "Open", on: true };
}

/** Admin > Fantasy Arena: Story Mode's seasons and episodes, from the first word to opening day. */
export function StoryStudioAdmin() {
  const [tick, setTick] = useState(0);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<{ season: number; episode: StudioEpisode } | null>(null);
  const [openSeason, setOpenSeason] = useState<number | "new" | null>(null);
  const [showFiles, setShowFiles] = useState(false);
  const { data, failed } = useAsync(() => arenaRpc<Studio>("fantasy_admin_story"), [tick]);

  async function run(fn: string, args: Record<string, unknown>, done: string) {
    setBusy(true);
    try {
      await arenaRpc(fn, args);
      toast.success(done);
      setTick((n) => n + 1);
      return true;
    } catch (e) {
      toast.error(pilotProblem(e));
      return false;
    } finally {
      setBusy(false);
    }
  }

  if (failed)
    return (
      <p role="alert" className="card-surface p-5 text-sm text-destructive">
        Could not load Story Mode. Confirm your two-factor sign-in and refresh.
      </p>
    );
  if (!data) return <div className="puntr-shimmer h-64 rounded-xl" aria-hidden />;
  if (editing)
    return (
      <section className="card-surface p-5" aria-label={`Episode ${editing.episode.number}`}>
        <StoryEpisodeEditor
          season={editing.season}
          episode={editing.episode}
          others={data.seasons.flatMap((s) =>
            s.episodes.filter((e) => e.id !== editing.episode.id),
          )}
          onClose={() => {
            setEditing(null);
            setTick((n) => n + 1);
          }}
        />
      </section>
    );
  const nextNumber = Math.max(0, ...data.seasons.map((s) => s.number)) + 1;
  return (
    <section className="card-surface space-y-5 p-5" aria-labelledby="story-studio-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 id="story-studio-title" className="text-xl font-bold">
            Story Mode: seasons and episodes
          </h3>
          <p className="mt-1 max-w-xl text-sm text-muted-foreground">
            Write, voice, draw and play an episode here before anyone else can see it. Members only
            reach an episode when it is open, its season is open and Story Mode is switched on.
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={() => setOpenSeason("new")}>
          Add a season
        </Button>
      </div>
      {openSeason === "new" && (
        <SeasonForm
          season={{ number: nextNumber, title: "", status: "draft", content: { squad: [] } }}
          isNew
          busy={busy}
          onCancel={() => setOpenSeason(null)}
          onSave={async (s) => {
            if (await run("fantasy_admin_story_season", seasonArgs(s), "Season added."))
              setOpenSeason(null);
          }}
        />
      )}
      {!data.seasons.length && openSeason !== "new" && (
        <p className="rounded-xl bg-muted/60 p-4 text-sm">
          There are no seasons yet. Add one, then add its first episode.
        </p>
      )}
      {data.seasons.map((s) => (
        <article key={s.number} className="space-y-3 rounded-xl border border-border p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h4 className="font-bold">
              Season {s.number}: {s.title}{" "}
              <Badge variant={s.status === "live" ? "default" : "secondary"}>
                {SEASON_STATUS[s.status]}
              </Badge>
            </h4>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setOpenSeason(openSeason === s.number ? null : s.number)}
              >
                {openSeason === s.number ? "Close" : "Edit season and squad"}
              </Button>
              <Button
                size="sm"
                variant={s.status === "live" ? "outline" : "default"}
                disabled={busy}
                onClick={() => {
                  const open = s.status !== "live";
                  const other = data.seasons.find((x) => x.status === "live" && x !== s);
                  if (
                    window.confirm(
                      open
                        ? `Open season ${s.number}?${other ? ` Season ${other.number} closes, because one season is open at a time.` : ""}`
                        : `Close season ${s.number}? Nobody can start its episodes. Members keep their progress.`,
                    )
                  )
                    void run(
                      "fantasy_admin_story_season",
                      seasonArgs({ ...s, status: open ? "live" : "vault" }),
                      open ? "The season is open." : "The season is closed.",
                    );
                }}
              >
                {s.status === "live" ? "Close season" : "Open season"}
              </Button>
              {!s.episodes.length && (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={() =>
                    window.confirm(`Delete season ${s.number}? This can't be undone.`) &&
                    void run(
                      "fantasy_admin_story_delete",
                      { p_season: s.number, p_episode: null },
                      "Season deleted.",
                    )
                  }
                >
                  Delete
                </Button>
              )}
            </div>
          </div>
          {openSeason === s.number && (
            <SeasonForm
              season={s}
              episodes={s.episodes.map((e) => e.number)}
              busy={busy}
              onCancel={() => setOpenSeason(null)}
              onSave={async (next) => {
                if (await run("fantasy_admin_story_season", seasonArgs(next), "Season saved."))
                  setOpenSeason(null);
              }}
            />
          )}
          <ul className="space-y-3">
            {s.episodes.map((e) => (
              <EpisodeRow
                key={e.id}
                season={s.number}
                episode={e}
                busy={busy}
                run={run}
                onEdit={() => setEditing({ season: s.number, episode: e })}
              />
            ))}
          </ul>
          <AddEpisode
            next={Math.max(0, ...s.episodes.map((e) => e.number)) + 1}
            busy={busy}
            onAdd={(number, title) =>
              run(
                "fantasy_admin_story_episode",
                { p_id: null, p_season: s.number, p_number: number, p_title: title },
                "Episode added. Open it to write the script.",
              )
            }
          />
        </article>
      ))}
      <div className="space-y-3">
        <Button
          size="sm"
          variant="outline"
          aria-expanded={showFiles}
          onClick={() => setShowFiles(!showFiles)}
        >
          {showFiles ? "Hide the files" : "Show all pictures, voices and scenes"}
        </Button>
        {showFiles && <FileList />}
      </div>
    </section>
  );
}

const seasonArgs = (s: Omit<StudioSeason, "episodes">) => ({
  p_number: s.number,
  p_title: s.title,
  p_status: s.status,
  p_content: s.content,
});

function AddEpisode({
  next,
  busy,
  onAdd,
}: {
  next: number;
  busy: boolean;
  onAdd: (number: number, title: string) => Promise<boolean>;
}) {
  const [title, setTitle] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (title.trim() && (await onAdd(next, title))) setTitle("");
  }
  return (
    <form onSubmit={(e) => void submit(e)} className="flex flex-wrap items-end gap-2">
      <label className="min-w-0 flex-1 text-xs font-semibold">
        Name of episode {next}
        <Input
          className="mt-1 h-11 rounded-xl"
          maxLength={80}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>
      <Button type="submit" variant="outline" className="h-11" disabled={busy || !title.trim()}>
        Add episode
      </Button>
    </form>
  );
}

function EpisodeRow({
  season,
  episode: e,
  busy,
  run,
  onEdit,
}: {
  season: number;
  episode: StudioEpisode;
  busy: boolean;
  run: (fn: string, args: Record<string, unknown>, done: string) => Promise<boolean>;
  onEdit: () => void;
}) {
  const [settings, setSettings] = useState(false);
  const [title, setTitle] = useState(e.title);
  const [number, setNumber] = useState(String(e.number));
  const [at, setAt] = useState(toField(e.release_at));
  const now = state(e);
  const release = (
    status: "draft" | "live",
    release_at: string | null,
    version: number | null,
    done: string,
  ) =>
    run(
      "fantasy_admin_story_release",
      { p_episode: e.id, p_status: status, p_release_at: release_at, p_version: version },
      done,
    );
  const later = fromField(at);
  return (
    <li className="space-y-3 rounded-xl bg-muted/40 p-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold">
            {e.number}. {e.title}{" "}
            <Badge variant={now.on ? "default" : "secondary"}>{now.label}</Badge>{" "}
            {e.draft_at && <Badge variant="outline">Unpublished changes</Badge>}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {e.version ? `Version ${e.version}` : "No script published yet"}. {e.started} started,{" "}
            {e.finished} finished, {e.full} with the full version.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={onEdit}>
            Edit script, voices and comic
          </Button>
          <Button
            size="sm"
            variant="outline"
            aria-expanded={settings}
            onClick={() => setSettings(!settings)}
          >
            {settings ? "Close" : "Open, schedule or rename"}
          </Button>
        </div>
      </div>
      {settings && (
        <div className="space-y-4 border-t border-border pt-3">
          <div className="flex flex-wrap items-end gap-2">
            <label className="text-xs font-semibold">
              Opens on (South African time)
              <input
                type="datetime-local"
                className={field}
                value={at}
                onChange={(x) => setAt(x.target.value)}
              />
            </label>
            <Button
              className="h-11"
              disabled={busy || !e.version || !later || Date.parse(later) <= Date.now()}
              onClick={() => void release("live", later, null, `It opens ${when(later!)}.`)}
            >
              Schedule
            </Button>
            <Button
              className="h-11"
              variant="outline"
              disabled={busy || !e.version || now.on}
              onClick={() =>
                window.confirm(`Open episode ${e.number} now?`) &&
                void release("live", null, null, "The episode is open.")
              }
            >
              Open now
            </Button>
            {e.status === "live" && (
              <Button
                className="h-11"
                variant="outline"
                disabled={busy}
                onClick={() =>
                  window.confirm(
                    "Close this episode? Nobody new can start it. People halfway through can finish.",
                  ) && void release("draft", null, null, "The episode is closed.")
                }
              >
                Close episode
              </Button>
            )}
          </div>
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(x) => {
              x.preventDefault();
              void run(
                "fantasy_admin_story_episode",
                { p_id: e.id, p_season: season, p_number: Number(number), p_title: title },
                "Saved.",
              );
            }}
          >
            <label className="w-20 text-xs font-semibold">
              Number
              <input
                inputMode="numeric"
                className={field}
                value={number}
                onChange={(x) => setNumber(x.target.value.replace(/\D/g, ""))}
              />
            </label>
            <label className="min-w-0 flex-1 text-xs font-semibold">
              Name
              <input
                className={field}
                maxLength={80}
                value={title}
                onChange={(x) => setTitle(x.target.value)}
              />
            </label>
            <Button type="submit" variant="outline" className="h-11" disabled={busy}>
              Save name
            </Button>
          </form>
          {e.versions.length > 1 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold">Earlier versions</p>
              <ul className="space-y-1">
                {e.versions.map((v) => (
                  <li key={v.version} className="flex items-center justify-between gap-3 text-sm">
                    <span>
                      Version {v.version}, {when(v.at)}
                    </span>
                    {v.version === e.version ? (
                      <Badge variant="secondary">In use</Badge>
                    ) : (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        onClick={() =>
                          window.confirm(`Use version ${v.version} for everyone who starts now?`) &&
                          void release(
                            e.status,
                            e.release_at,
                            v.version,
                            `Version ${v.version} is in use.`,
                          )
                        }
                      >
                        Use this one
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {!e.started && (
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() =>
                window.confirm(
                  `Delete episode ${e.number} and its script? This can't be undone. Download the script first if you want to keep it.`,
                ) &&
                void run(
                  "fantasy_admin_story_delete",
                  { p_season: season, p_episode: e.id },
                  "Episode deleted.",
                )
              }
            >
              Delete episode
            </Button>
          )}
        </div>
      )}
    </li>
  );
}

/** The season's name, words, pictures and squad. */
function SeasonForm({
  season,
  episodes = [],
  isNew = false,
  busy,
  onSave,
  onCancel,
}: {
  season: Omit<StudioSeason, "episodes">;
  /** The episodes that need a card picture. */
  episodes?: number[];
  isNew?: boolean;
  busy: boolean;
  onSave: (s: Omit<StudioSeason, "episodes">) => Promise<void>;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(season.title);
  const [content, setContent] = useState<SeasonContent>({
    ...season.content,
    intro: season.content.intro ?? "",
    media: season.content.media ?? {},
    squad: season.content.squad ?? [],
  });
  const files = useStoryFiles(Object.values(content.media ?? {}), `s${season.number}`);
  const add = async (file: File, kind: MediaKind, put?: Path, key?: string) => {
    const at = await files.send(file, kind);
    if (!at) return;
    setContent((c) => {
      const media = c.media ?? {};
      const name =
        key ??
        freeId(
          at
            .split("/")
            .pop()!
            .replace(/-[a-z0-9]+\.[a-z0-9]+$/, "")
            .replace(/-/g, "_"),
          Object.keys(media),
        );
      const next = { ...c, media: { ...media, [name]: at } };
      return put ? setAt(next, put, name) : next;
    });
  };
  const ctx: StoryFieldsContext = {
    root: content,
    change: (next) => setContent(next as SeasonContent),
    upload: (file, kind, path) => add(file, kind, path),
    files: Object.entries(content.media ?? {}).map(([key, path]) => ({
      key,
      kind: mediaKind(path),
    })),
    players: {},
    scenes: {},
    choices: {},
  };
  /** The season page looks for these names. */
  const pictures: [string, string][] = [
    ["hero", "Season picture"],
    ["hero_left", "Season picture, left player"],
    ["hero_right", "Season picture, right player"],
    ...episodes.map((n): [string, string] => [`episode_${n}`, `Episode ${n} card`]),
  ];
  return (
    <div className="space-y-4 rounded-xl bg-muted/40 p-4">
      <label className="block text-xs font-semibold">
        Season name
        <input
          className={field}
          maxLength={80}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>
      <label className="block text-xs font-semibold">
        Opening words
        <textarea
          rows={2}
          className={`${field} !h-auto py-2`}
          value={content.intro}
          onChange={(e) => setContent({ ...content, intro: e.target.value })}
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-xs font-semibold">
          Coming next, small heading
          <input
            className={field}
            value={content.next?.label ?? ""}
            onChange={(e) =>
              setContent({
                ...content,
                next: { title: content.next?.title ?? "", label: e.target.value },
              })
            }
          />
        </label>
        <label className="block text-xs font-semibold">
          Coming next, name
          <input
            className={field}
            value={content.next?.title ?? ""}
            onChange={(e) =>
              setContent({ ...content, next: { ...content.next, title: e.target.value } })
            }
          />
        </label>
      </div>
      {!isNew && (
        <fieldset className="rounded-xl border border-border p-3">
          <legend className="px-1 text-xs font-semibold">Pictures</legend>
          <ul className="grid gap-3 sm:grid-cols-2">
            {pictures.map(([key, label]) => {
              const path = content.media?.[key];
              const link = path ? files.links[path] : undefined;
              return (
                <li key={key} className="flex items-center gap-3 text-sm">
                  {link ? (
                    <img src={link} alt="" className="size-12 rounded-xl object-cover" />
                  ) : (
                    <span className="size-12 rounded-xl bg-muted" aria-hidden />
                  )}
                  <span className="min-w-0 flex-1">{label}</span>
                  <label className="cursor-pointer rounded-xl border border-input px-3 py-2 text-xs font-semibold focus-within:ring-2 focus-within:ring-ring hover:bg-muted">
                    {path ? "Replace" : "Add"}
                    <span className="sr-only"> {label}</span>
                    <input
                      type="file"
                      accept="image/webp,image/png"
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (file) void add(file, "picture", undefined, key);
                      }}
                    />
                  </label>
                </li>
              );
            })}
          </ul>
        </fieldset>
      )}
      <fieldset className="rounded-xl border border-border p-3">
        <legend className="px-1 text-xs font-semibold">Season squad</legend>
        <StoryFields path={["squad"]} ctx={ctx} />
      </fieldset>
      <div className="flex gap-2">
        <Button
          size="sm"
          disabled={busy || !title.trim()}
          onClick={() =>
            void onSave({
              ...season,
              title,
              content: { ...content, next: content.next?.title ? content.next : null },
            })
          }
        >
          {isNew ? "Add season" : "Save season"}
        </Button>
        <Button size="sm" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

function FileList() {
  const [tick, setTick] = useState(0);
  const { data, failed } = useAsync(() => studioFiles(), [tick]);
  if (failed)
    return (
      <p role="alert" className="text-sm text-destructive">
        Could not list the files. Confirm your two-factor sign-in and try again.
      </p>
    );
  if (!data) return <div className="puntr-shimmer h-24 rounded-xl" aria-hidden />;
  if (!data.length) return <p className="text-sm text-muted-foreground">There are no files yet.</p>;
  return (
    <ul className="divide-y divide-border rounded-xl border border-border text-sm">
      {data.map((f) => (
        <li key={f.path} className="flex items-center justify-between gap-3 p-3">
          <span className="min-w-0 flex-1 truncate">
            {f.path}{" "}
            <span className="text-xs text-muted-foreground">
              {Math.max(1, Math.round(f.size / 1024))} KB
            </span>
          </span>
          {f.used ? (
            <Badge variant="secondary">In use</Badge>
          ) : (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                if (!window.confirm("Remove this file? This can't be undone.")) return;
                studioRemove({ data: { path: f.path } })
                  .then(() => {
                    toast.success("File removed.");
                    setTick((n) => n + 1);
                  })
                  .catch(() => toast.error("That file is in use or could not be removed."));
              }}
            >
              Remove
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}
