import { ArrowDown, ArrowUp, Plus, Trash2, Upload } from "lucide-react";
import { useId, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  canGrow,
  CHOICE_FIELDS,
  extras,
  FIELD_LABELS,
  getAt,
  KIND_FIELDS,
  MEDIA_FIELDS,
  newItem,
  setAt,
  type MediaKind,
  type Path,
} from "@/lib/arena-story/studio";

export interface StoryFieldsContext {
  /** The whole episode or season being edited, and how to change it. */
  root: unknown;
  change: (next: unknown) => void;
  /** The files this one knows: its own short name, and what kind it is. */
  files: { key: string; kind: MediaKind }[];
  /** Sends a new file and puts it in this place. */
  upload: (file: File, kind: MediaKind, path: Path) => Promise<void>;
  players: Record<string, string>;
  scenes: Record<string, string>;
  /** Choice name to its answers, for "only shown when". */
  choices: Record<string, string[]>;
}

const box =
  "mt-1 block w-full rounded-xl border border-input bg-background px-3 py-2 text-sm font-normal";
export const ACCEPT: Record<MediaKind, string> = {
  picture: "image/webp,image/png",
  voice: "audio/mpeg,audio/mp4,.mp3,.m4a",
  clip: "video/mp4",
};
const PLAYER_FIELDS = new Set(["player", "keeper", "out", "captain"]);
const MOVES = new Set(["lines", "panels", "options", "squad", "pages", "faces"]);
const sentence = (s: string) => {
  const plain = s.replace(/[-_@]/g, " ").trim();
  return plain.charAt(0).toUpperCase() + plain.slice(1);
};
const labelOf = (key: string | number, ctx: StoryFieldsContext) =>
  typeof key === "number"
    ? String(key + 1)
    : (FIELD_LABELS[key] ?? ctx.players[key] ?? sentence(key));

/** A short title for one part of a list, so a long list can be read while it is closed. */
function summary(value: unknown): string {
  if (typeof value !== "object" || !value) return "";
  const v = value as Record<string, unknown>;
  for (const k of ["title", "name", "text", "caption"]) {
    const x = v[k];
    if (typeof x === "string" && x) return x.slice(0, 60);
    if (x && typeof x === "object" && typeof (x as { text?: unknown }).text === "string")
      return (x as { text: string }).text.slice(0, 60);
  }
  return v["line"] ? summary(v["line"]) : "";
}

/** One place in an episode, drawn as fields. It walks whatever is there, so no part of an episode is out of reach. */
export function StoryFields({
  path,
  ctx,
  hide = [],
}: {
  path: Path;
  ctx: StoryFieldsContext;
  hide?: string[];
}) {
  const value = getAt(ctx.root, path);
  if (Array.isArray(value)) return <ListFields path={path} list={value} ctx={ctx} />;
  if (value && typeof value === "object")
    return <GroupFields path={path} value={value} ctx={ctx} hide={hide} />;
  return <OneField path={path} value={value} ctx={ctx} />;
}

function GroupFields({
  path,
  value,
  ctx,
  hide,
}: {
  path: Path;
  value: object;
  ctx: StoryFieldsContext;
  hide: string[];
}) {
  const more = extras(path, value);
  const added = extras(path, {});
  const set = (at: Path, v: unknown) => ctx.change(setAt(ctx.root, at, v));
  const keys = Object.keys(value).filter((k) => !hide.includes(k));
  const simple = keys.filter((k) => typeof (value as Record<string, unknown>)[k] !== "object");
  const nested = keys.filter((k) => !simple.includes(k));
  return (
    <div className="space-y-3">
      {simple.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {simple.map((k) => (
            <div key={k} className={/^(text|body|intro|how)$/.test(k) ? "sm:col-span-2" : ""}>
              <OneField
                path={[...path, k]}
                value={(value as Record<string, unknown>)[k]}
                ctx={ctx}
                onRemove={k in added ? () => set([...path, k], undefined) : undefined}
              />
            </div>
          ))}
        </div>
      )}
      {nested.map((k) => (
        <fieldset key={k} className="rounded-xl border border-border p-3">
          <legend className="flex items-center gap-1 px-1 text-xs font-semibold">
            {labelOf(k, ctx)}
            {k in added && (
              <button
                type="button"
                aria-label={`Take away: ${labelOf(k, ctx)}`}
                className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-muted"
                onClick={() => set([...path, k], undefined)}
              >
                <Trash2 className="size-3.5" aria-hidden />
              </button>
            )}
          </legend>
          {k === "when" ? (
            <WhenFields path={[...path, k]} ctx={ctx} />
          ) : (
            <StoryFields path={[...path, k]} ctx={ctx} />
          )}
        </fieldset>
      ))}
      {Object.keys(more).length > 0 && (
        <div className="flex flex-wrap gap-2">
          {Object.entries(more).map(([k, start]) => (
            <Button
              key={k}
              size="sm"
              variant="outline"
              onClick={() => set([...path, k], structuredClone(start))}
            >
              <Plus className="size-3.5" aria-hidden /> {labelOf(k, ctx)}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}

function ListFields({ path, list, ctx }: { path: Path; list: unknown[]; ctx: StoryFieldsContext }) {
  const grows = canGrow(path);
  const moves = MOVES.has(String(path.at(-1)));
  const set = (next: unknown[]) => ctx.change(setAt(ctx.root, path, next));
  const swap = (i: number, j: number) => {
    const next = [...list];
    [next[i], next[j]] = [next[j], next[i]];
    set(next);
  };
  const tool =
    "grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-muted disabled:opacity-30";
  return (
    <div className="space-y-2">
      {list.map((item, i) => {
        const tools = (
          <span className="flex shrink-0">
            {moves && (
              <>
                <button
                  type="button"
                  className={tool}
                  disabled={i === 0}
                  aria-label={`Move ${i + 1} up`}
                  onClick={() => swap(i, i - 1)}
                >
                  <ArrowUp className="size-4" aria-hidden />
                </button>
                <button
                  type="button"
                  className={tool}
                  disabled={i === list.length - 1}
                  aria-label={`Move ${i + 1} down`}
                  onClick={() => swap(i, i + 1)}
                >
                  <ArrowDown className="size-4" aria-hidden />
                </button>
              </>
            )}
            {grows && (
              <button
                type="button"
                className={tool}
                aria-label={`Remove ${i + 1}`}
                onClick={() => set(list.filter((_, n) => n !== i))}
              >
                <Trash2 className="size-4" aria-hidden />
              </button>
            )}
          </span>
        );
        if (typeof item !== "object" || !item)
          return (
            <div key={i} className="flex items-end gap-1">
              <div className="flex-1">
                <OneField path={[...path, i]} value={item} ctx={ctx} />
              </div>
              {tools}
            </div>
          );
        return (
          <div key={i} className="flex items-start gap-1 rounded-xl bg-muted/40 p-2">
            <details className="min-w-0 flex-1">
              <summary className="min-h-9 cursor-pointer content-center text-sm font-semibold">
                {i + 1}. <span className="font-normal">{summary(item)}</span>
              </summary>
              <div className="pt-2">
                <StoryFields path={[...path, i]} ctx={ctx} />
              </div>
            </details>
            {tools}
          </div>
        );
      })}
      {grows && (
        <Button size="sm" variant="outline" onClick={() => set([...list, newItem(path, list)])}>
          <Plus className="size-3.5" aria-hidden /> Add one
        </Button>
      )}
    </div>
  );
}

function OneField({
  path,
  value,
  ctx,
  onRemove,
}: {
  path: Path;
  value: unknown;
  ctx: StoryFieldsContext;
  onRemove?: (() => void) | undefined;
}) {
  const id = useId();
  const key = path.at(-1)!;
  const name = String(typeof key === "number" ? path.at(-2) : key);
  const set = (v: unknown) => ctx.change(setAt(ctx.root, path, v));
  const label = typeof key === "number" ? `${labelOf(name, ctx)} ${key + 1}` : labelOf(key, ctx);
  const media =
    name === "faces" ? "picture" : typeof key === "string" ? MEDIA_FIELDS[key] : undefined;

  let options: Record<string, string> | undefined;
  if (name === "kind")
    options = path.includes("calls")
      ? KIND_FIELDS.call
      : path.includes("own")
        ? KIND_FIELDS.own
        : undefined;
  else if (PLAYER_FIELDS.has(name) || name === "players") options = ctx.players;
  else if (name === "next" && path[0] === "scenes") options = ctx.scenes;
  else if (typeof key === "string") options = CHOICE_FIELDS[key];
  // A scene's own type and the names other parts point at are shown, not typed over.
  const fixed =
    (name === "kind" && !options) || name === "id" || (name === "slug" && value !== "player");

  let field;
  if (media)
    return (
      <MediaField
        path={path}
        value={value}
        kind={media}
        label={label}
        ctx={ctx}
        onRemove={onRemove}
      />
    );
  if (typeof value === "boolean")
    field = (
      <input
        id={id}
        type="checkbox"
        className="mt-2 block size-5 accent-primary"
        checked={value}
        onChange={(e) => set(e.target.checked)}
      />
    );
  else if (options && !fixed)
    field = (
      <select
        id={id}
        className={`${box} h-11`}
        value={String(value ?? "")}
        onChange={(e) => set(typeof value === "number" ? Number(e.target.value) : e.target.value)}
      >
        {!(String(value ?? "") in options) && (
          <option value={String(value ?? "")}>{String(value || "Choose")}</option>
        )}
        {Object.entries(options).map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
    );
  else if (typeof value === "number") field = <NumberField id={id} value={value} set={set} />;
  else if (/^(text|body|intro|how|caption|hint)$/.test(name) || path.includes("notes"))
    field = (
      <textarea
        id={id}
        rows={2}
        className={box}
        value={String(value ?? "")}
        onChange={(e) => set(e.target.value)}
      />
    );
  else
    field = (
      <input
        id={id}
        className={`${box} h-11 read-only:bg-muted/60 read-only:text-muted-foreground`}
        readOnly={fixed}
        value={String(value ?? "")}
        onChange={(e) => set(e.target.value)}
      />
    );
  return (
    <div>
      <span className="flex min-h-5 items-center justify-between">
        <label htmlFor={id} className="text-xs font-semibold">
          {label}
        </label>
        {onRemove && <TakeAway label={label} onClick={onRemove} />}
      </span>
      {field}
    </div>
  );
}

const TakeAway = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <button
    type="button"
    aria-label={`Take away: ${label}`}
    className="grid size-7 place-items-center rounded-lg text-muted-foreground hover:bg-muted"
    onClick={onClick}
  >
    <Trash2 className="size-3.5" aria-hidden />
  </button>
);

/** Keeps what is typed, such as a lone minus sign, until it is a number. */
function NumberField({ id, value, set }: { id: string; value: number; set: (n: number) => void }) {
  const [typed, setTyped] = useState<string | null>(null);
  return (
    <input
      id={id}
      inputMode="numeric"
      className={`${box} h-11 tnum`}
      value={typed ?? String(value)}
      onChange={(e) => {
        setTyped(e.target.value);
        const n = Number(e.target.value);
        if (e.target.value.trim() && Number.isFinite(n)) set(n);
      }}
      onBlur={() => setTyped(null)}
    />
  );
}

function MediaField({
  path,
  value,
  kind,
  label,
  ctx,
  onRemove,
}: {
  path: Path;
  value: unknown;
  kind: MediaKind;
  label: string;
  ctx: StoryFieldsContext;
  onRemove?: (() => void) | undefined;
}) {
  const id = useId();
  return (
    <div>
      <span className="flex min-h-5 items-center justify-between">
        <label htmlFor={id} className="text-xs font-semibold">
          {label}
        </label>
        {onRemove && <TakeAway label={label} onClick={onRemove} />}
      </span>
      <div className="mt-1 flex gap-2">
        <select
          id={id}
          className={`${box} !mt-0 h-11 min-w-0 flex-1`}
          value={String(value ?? "")}
          onChange={(e) => ctx.change(setAt(ctx.root, path, e.target.value))}
        >
          <option value="">None yet</option>
          {ctx.files
            .filter((f) => f.kind === kind)
            .map((f) => (
              <option key={f.key} value={f.key}>
                {sentence(f.key)}
              </option>
            ))}
        </select>
        <UploadButton
          kind={kind}
          label={`Upload: ${label}`}
          onFile={(file) => ctx.upload(file, kind, path)}
        />
      </div>
    </div>
  );
}

export function UploadButton({
  kind,
  label,
  onFile,
}: {
  kind: MediaKind;
  label: string;
  onFile: (file: File) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <label
      className={`grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl border border-input focus-within:ring-2 focus-within:ring-ring hover:bg-muted ${busy ? "pointer-events-none opacity-50" : ""}`}
    >
      <Upload className="size-4" aria-hidden />
      <span className="sr-only">{busy ? "Sending" : label}</span>
      <input
        type="file"
        accept={ACCEPT[kind]}
        className="sr-only"
        disabled={busy}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          setBusy(true);
          void onFile(file).finally(() => setBusy(false));
        }}
      />
    </label>
  );
}

/** "Only shown when": one row for each condition. An answer can be left out with "is not". */
function WhenFields({ path, ctx }: { path: Path; ctx: StoryFieldsContext }) {
  const when = (getAt(ctx.root, path) ?? {}) as Record<string, string[]>;
  const set = (next: Record<string, string[]>) => ctx.change(setAt(ctx.root, path, next));
  const known: Record<string, string[]> = { "@result": ["win", "loss"], ...ctx.choices };
  const name = (k: string) =>
    k === "@result"
      ? "The result"
      : k === "out"
        ? "Left out"
        : k === "captain"
          ? "Captain"
          : sentence(k);
  const value = (v: string) =>
    v === "win" ? "won" : v === "loss" ? "lost" : (ctx.players[v] ?? sentence(v));
  const free = Object.keys(known).find((k) => !(k in when));
  const select = `${box} !mt-0 h-11 !w-auto min-w-0 flex-1`;
  return (
    <div className="space-y-2">
      {Object.entries(when).map(([k, options]) => {
        const first = options[0] ?? "";
        const not = first.startsWith("!");
        return (
          <div key={k} className="flex flex-wrap gap-2">
            <select
              aria-label="What to look at"
              className={select}
              value={k}
              onChange={(e) => {
                const { [k]: _, ...rest } = when;
                set({ ...rest, [e.target.value]: [known[e.target.value]?.[0] ?? ""] });
              }}
            >
              {Object.keys(known)
                .filter((x) => x === k || !(x in when))
                .map((x) => (
                  <option key={x} value={x}>
                    {name(x)}
                  </option>
                ))}
            </select>
            <select
              aria-label="Is or is not"
              className={select}
              value={not ? "!" : ""}
              onChange={(e) => set({ ...when, [k]: [e.target.value + first.replace("!", "")] })}
            >
              <option value="">is</option>
              <option value="!">is not</option>
            </select>
            <select
              aria-label="Answer"
              className={select}
              value={first.replace("!", "")}
              onChange={(e) => set({ ...when, [k]: [(not ? "!" : "") + e.target.value] })}
            >
              {(known[k] ?? []).map((v) => (
                <option key={v} value={v}>
                  {value(v)}
                </option>
              ))}
            </select>
            {Object.keys(when).length > 1 && (
              <TakeAway
                label={name(k)}
                onClick={() => {
                  const { [k]: _, ...rest } = when;
                  set(rest);
                }}
              />
            )}
          </div>
        );
      })}
      {free && (
        <Button
          size="sm"
          variant="outline"
          onClick={() => set({ ...when, [free]: [known[free]?.[0] ?? ""] })}
        >
          <Plus className="size-3.5" aria-hidden /> And also
        </Button>
      )}
    </div>
  );
}
