import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAsync } from "@/hooks/use-async";
import { arenaRpc } from "@/lib/fantasy-access";
import { readArena, type FeedEvent, type ReportStatus, type RoundKind } from "@/lib/fantasy-arena";
import {
  eventPoints,
  MAX_PER_CLUB,
  SCORING,
  SOCCER_RULES_VERSION,
  SQUAD_BUDGET,
  SQUAD_SIZE,
  type ArenaEventType,
  type ArenaPosition,
} from "@/lib/fantasy-rules";
import { formatTime } from "@/lib/format";

interface Overview {
  needs_engine: boolean;
  paused: boolean;
  squads: number;
  played_7d: number;
  next_at: string | null;
  rounds: {
    id: string;
    kind: RoundKind;
    season: number | null;
    number: number;
    stage: number | null;
    status: "open" | "locked" | "final";
    locks_at: string;
    entries: number;
    corrections: number;
  }[];
  reports: {
    id: string;
    round_id: string;
    kind: RoundKind;
    number: number;
    name: string;
    username: string;
    message: string;
    status: ReportStatus;
    reply: string | null;
    at: string;
  }[];
}
interface RoundDetail {
  id: string;
  kind: RoundKind;
  number: number;
  status: "open" | "locked" | "final";
  clubs: Record<string, string>;
  fixtures: {
    id: string;
    home: string;
    away: string;
    home_score: number | null;
    away_score: number | null;
    engine: string | null;
    events: FeedEvent[];
    players: { slug: string; club: string; name: string; position: ArenaPosition }[];
  }[];
  corrections: {
    fixture_id: string;
    action: "added" | "removed";
    event: FeedEvent;
    reason: string;
    at: string;
    by: string | null;
  }[];
}

const KIND: Record<RoundKind, string> = { league: "Round", sprint: "Sprint", cup: "Cup" };
const STATUS = { open: "Not started", locked: "Playing", final: "Finished" } as const;
/** What an admin can add to or take out of a match. Appearances and substitutions are left alone. */
const EVENTS: Partial<Record<ArenaEventType, string>> = {
  goal: "Goal",
  assist: "Assist",
  clean_sheet: "Clean sheet",
  saves: "Three saves",
  yellow: "Yellow card",
  red: "Red card",
  own_goal: "Own goal",
};
const ERRORS: Record<string, string> = {
  arena_paused: "Football is paused. Start it again first.",
  cup_stands: "A cup result stands, because the next cup round is drawn from it.",
  round_not_final: "Wait until the round has finished.",
  reason_length: "Write at least 5 characters. Players see what you write.",
  event_not_found: "That event is no longer there. Refresh and look again.",
  event_invalid: "Check the player, the minute (1 to 90) and the event.",
  not_admin: "Confirm your two-factor sign-in and try again.",
};
const problem = (e: unknown) =>
  ERRORS[(e as { message?: string })?.message ?? ""] ?? "That did not work. Please try again.";
const when = (iso: string) =>
  `${new Date(iso).toLocaleDateString("en-ZA", { timeZone: "Africa/Johannesburg", weekday: "short", day: "numeric", month: "short" })}, ${formatTime(iso)}`;
const signed = (n: number) => (n > 0 ? `+${n}` : String(n));
const field =
  "mt-1 block h-11 w-full rounded-xl border border-input bg-background px-3 text-sm font-normal";

/** Admin > Fantasy Arena: pause and start, check and correct results, answer reports, run test contests. */
export function FantasyArenaControlAdmin() {
  const [tick, setTick] = useState(0);
  const [busy, setBusy] = useState(false);
  const [openRound, setOpenRound] = useState<string | null>(null);
  const { data, failed } = useAsync(() => readArena<Overview>("fantasy_admin_overview"), [tick]);
  const refresh = () => setTick((n) => n + 1);

  async function run(fn: string, args: Record<string, unknown>, done: string) {
    setBusy(true);
    try {
      await arenaRpc(fn, args);
      toast.success(done);
      refresh();
      return true;
    } catch (e) {
      toast.error(problem(e));
      return false;
    } finally {
      setBusy(false);
    }
  }

  if (failed)
    return (
      <p role="alert" className="card-surface p-5 text-sm text-destructive">
        Could not load the Fantasy Arena controls. Confirm your two-factor sign-in and refresh.
      </p>
    );
  if (!data) return <div className="puntr-shimmer h-64 rounded-xl" aria-hidden />;
  const waiting = data.reports.filter((r) => r.status === "open").length;

  return (
    <>
      <section className="card-surface space-y-5 p-5" aria-labelledby="arena-control-title">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 id="arena-control-title" className="text-xl font-bold">
              Rounds and results
            </h3>
            <p className="mt-1 max-w-xl text-sm text-muted-foreground">
              Rounds run by themselves. Use this to pause play, check a match, correct a result or
              answer a report.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={refresh}>
            Refresh
          </Button>
        </div>

        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["Squads saved", String(data.squads)],
            ["Members who played, last 7 days", String(data.played_7d)],
            [
              "Next daily round",
              data.paused ? "Paused" : data.next_at ? when(data.next_at) : "None yet",
            ],
            ["Reports to answer", String(waiting)],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl bg-muted/60 p-3">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="mt-1 text-lg font-extrabold tnum">{value}</dd>
            </div>
          ))}
        </dl>

        <div className="rounded-xl border border-border">
          <div className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <p className="text-sm font-semibold">
                Football{" "}
                <Badge variant={data.paused ? "destructive" : "secondary"}>
                  {data.paused ? "Paused" : "Running"}
                </Badge>
              </p>
              <p className="mt-0.5 max-w-xl text-xs text-muted-foreground">
                Pausing lets matches under way finish and stops anything new. When you start again,
                missed daily rounds move to the next free evening, so nobody loses one.
              </p>
            </div>
            <Button
              size="sm"
              variant={data.paused ? "default" : "outline"}
              disabled={busy}
              onClick={() => {
                if (data.paused || window.confirm("Pause football? Players see a notice."))
                  void run(
                    "fantasy_admin_set_paused",
                    { p_paused: !data.paused },
                    data.paused ? "Football is running again." : "Football is paused.",
                  );
              }}
            >
              {data.paused ? "Start again" : "Pause"}
            </Button>
          </div>
          <p className="border-t border-border px-4 py-3 text-xs text-muted-foreground">
            Rugby and basketball get their own switch here when they are built.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={busy || data.paused}
            onClick={() =>
              void run("fantasy_admin_quick_sprint", {}, "Test sprint kicks off in two minutes.")
            }
          >
            Start a test sprint
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={busy || data.paused}
            onClick={() =>
              void run("fantasy_admin_quick_cup", {}, "Test cup kicks off in two minutes.")
            }
          >
            Start a test cup
          </Button>
          <p className="text-xs text-muted-foreground">
            Everyone with access can join a test. Save a squad first.
          </p>
        </div>

        {data.rounds.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
            Nothing has been played yet.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {data.rounds.map((r) => (
              <li key={r.id} className="py-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">
                      {KIND[r.kind]} {r.number}
                      {r.stage ? `, stage ${r.stage} of 3` : ""}
                      {r.season ? `, season ${r.season}` : ""}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {when(r.locks_at)} · {STATUS[r.status]} · {r.entries}{" "}
                      {r.entries === 1 ? "member" : "members"}
                      {r.corrections > 0 && ` · corrected ${r.corrections}x`}
                    </p>
                  </div>
                  {r.status !== "open" && (
                    <Button
                      size="sm"
                      variant="outline"
                      aria-expanded={openRound === r.id}
                      onClick={() => setOpenRound(openRound === r.id ? null : r.id)}
                    >
                      {openRound === r.id ? "Close" : "Check result"}
                    </Button>
                  )}
                </div>
                {openRound === r.id && <RoundCheck round={r.id} onChange={refresh} />}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card-surface space-y-4 p-5" aria-labelledby="arena-reports-title">
        <div>
          <h3 id="arena-reports-title" className="text-xl font-bold">
            Reports from players
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            If a player is right, correct the result first, then answer. Only that player sees your
            answer.
          </p>
        </div>
        {data.reports.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
            No reports.
          </p>
        ) : (
          <ul className="space-y-3">
            {data.reports.map((r) => (
              <li key={r.id} className="space-y-3 rounded-xl border border-border p-4">
                <p className="text-xs text-muted-foreground">
                  {r.name} @{r.username} · {KIND[r.kind]} {r.number} · {when(r.at)}
                </p>
                <p className="whitespace-pre-line text-sm">{r.message}</p>
                {r.status === "open" ? (
                  <Answer
                    busy={busy}
                    onAnswer={(status, reply) =>
                      run(
                        "fantasy_admin_answer_report",
                        { p_report: r.id, p_status: status, p_reply: reply },
                        "Answer saved.",
                      )
                    }
                    onCheck={() => setOpenRound(r.round_id)}
                  />
                ) : (
                  <p className="text-sm font-semibold">
                    {r.status === "corrected" ? "Corrected" : "Result stands"}: {r.reply}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <details className="card-surface p-5">
        <summary className="min-h-11 cursor-pointer text-xl font-bold">Football rules</summary>
        <p className="mt-2 text-sm text-muted-foreground">
          Rules version {SOCCER_RULES_VERSION}. {SQUAD_SIZE} players, one keeper, at most{" "}
          {MAX_PER_CLUB} from one club, budget {SQUAD_BUDGET}, captain counts double. Rules change
          with a release, so a season never changes halfway through.
        </p>
        <ul className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          {[
            ["Starting", signed(SCORING.start)],
            ["Playing 60 minutes", signed(SCORING.sixty)],
            [
              "Goal: keeper or defender, midfielder, forward",
              `+${SCORING.goal.DEF}, +${SCORING.goal.MID}, +${SCORING.goal.FWD}`,
            ],
            ["Assist", signed(SCORING.assist)],
            [
              "Clean sheet: keeper or defender, midfielder",
              `+${SCORING.clean_sheet.DEF}, +${SCORING.clean_sheet.MID}`,
            ],
            ["Every three saves", signed(SCORING.saves)],
            ["Yellow, red, own goal", `${SCORING.yellow}, ${SCORING.red}, ${SCORING.own_goal}`],
          ].map(([what, points]) => (
            <li key={what} className="flex justify-between gap-3 border-b border-border py-1.5">
              <span>{what}</span>
              <span className="whitespace-nowrap font-bold tnum">{points}</span>
            </li>
          ))}
        </ul>
      </details>
    </>
  );
}

function Answer({
  busy,
  onAnswer,
  onCheck,
}: {
  busy: boolean;
  onAnswer: (status: ReportStatus, reply: string) => Promise<boolean>;
  onCheck: () => void;
}) {
  const [reply, setReply] = useState("");
  const ready = reply.trim().length >= 5 && !busy;
  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium">
        Your answer
        <Textarea
          value={reply}
          onChange={(e) => setReply(e.target.value)}
          maxLength={500}
          rows={2}
          className="mt-1"
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={onCheck}>
          Check result
        </Button>
        <Button size="sm" disabled={!ready} onClick={() => void onAnswer("corrected", reply)}>
          We corrected it
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={!ready}
          onClick={() => void onAnswer("stands", reply)}
        >
          The result stands
        </Button>
      </div>
    </div>
  );
}

/** One round's matches with every event, and the form that adds one or takes one out. */
function RoundCheck({ round, onChange }: { round: string; onChange: () => void }) {
  const [tick, setTick] = useState(0);
  const [busy, setBusy] = useState(false);
  const { data, failed } = useAsync(
    () => arenaRpc<RoundDetail>("fantasy_admin_round", { p_round: round }),
    [round, tick],
  );
  if (failed) return <p className="mt-3 text-sm text-destructive">Could not load this round.</p>;
  if (!data) return <div className="puntr-shimmer mt-3 h-32 rounded-xl" aria-hidden />;
  const editable = data.status === "final" && data.kind !== "cup";

  async function correct(
    fixture: string,
    action: "added" | "removed",
    event: FeedEvent,
    reason: string,
  ) {
    setBusy(true);
    try {
      await arenaRpc("fantasy_admin_correct", {
        p_fixture: fixture,
        p_action: action,
        p_event: event,
        p_reason: reason,
      });
      toast.success("Corrected. Points and places are worked out again.");
      setTick((n) => n + 1);
      onChange();
      return true;
    } catch (e) {
      toast.error(problem(e));
      return false;
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3 space-y-4 rounded-xl bg-muted/50 p-2 sm:p-4">
      <p className="text-xs text-muted-foreground">
        {editable
          ? "A correction changes the score, everyone's points, places, head to head and the season table. Players see it with your reason. Clean sheets don't change by themselves: correct those too."
          : data.kind === "cup"
            ? "Cup results can be read here but not changed, because the next cup round is drawn from them."
            : "This round is still playing. You can correct it once it has finished."}
      </p>
      {data.fixtures.map((f) => {
        const names = new Map(f.players.map((p) => [p.slug, p]));
        return (
          <div key={f.id} className="space-y-3 rounded-xl bg-card p-3 sm:p-4">
            <p className="font-semibold">
              {data.clubs[f.home]} {f.home_score ?? "-"} : {f.away_score ?? "-"}{" "}
              {data.clubs[f.away]}
            </p>
            {data.status === "final" && (
              <ul className="divide-y divide-border text-sm">
                {f.events
                  .filter((e) => EVENTS[e.t])
                  .map((e, i) => (
                    <li key={i} className="flex items-center gap-x-2 py-1.5 sm:gap-x-3">
                      <span className="w-9 text-muted-foreground tnum">{e.m}&apos;</span>
                      <span className="min-w-0 flex-1">
                        {EVENTS[e.t]}: {names.get(e.p)?.name ?? e.p}{" "}
                        <span className="hidden text-muted-foreground sm:inline">
                          ({data.clubs[e.c]})
                        </span>
                      </span>
                      <span className="w-8 text-right font-bold tnum">{signed(e.v)}</span>
                      {editable && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() => {
                            const reason = window.prompt(
                              `Take out "${EVENTS[e.t]}: ${names.get(e.p)?.name}"? Write the reason. Players see it.`,
                            );
                            if (reason !== null) void correct(f.id, "removed", e, reason);
                          }}
                        >
                          Take out
                        </Button>
                      )}
                    </li>
                  ))}
              </ul>
            )}
            {editable && (
              <AddEvent
                fixture={f}
                clubs={data.clubs}
                busy={busy}
                onAdd={(event, reason) => correct(f.id, "added", event, reason)}
              />
            )}
          </div>
        );
      })}
      {data.corrections.length > 0 && (
        <div className="text-sm">
          <p className="font-semibold">Corrections made</p>
          <ul className="mt-1 space-y-1 text-muted-foreground">
            {data.corrections.map((c) => (
              <li key={c.at}>
                {when(c.at)}, {c.by ?? "an admin"}: {c.action === "added" ? "added" : "took out"}{" "}
                {(EVENTS[c.event.t] ?? c.event.t).toLowerCase()} ({c.event.p}, {c.event.m}&apos;).{" "}
                {c.reason}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function AddEvent({
  fixture,
  clubs,
  busy,
  onAdd,
}: {
  fixture: RoundDetail["fixtures"][number];
  clubs: Record<string, string>;
  busy: boolean;
  onAdd: (event: FeedEvent, reason: string) => Promise<boolean>;
}) {
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<ArenaEventType>("goal");
  const [slug, setSlug] = useState("");
  const [minute, setMinute] = useState("45");
  const [reason, setReason] = useState("");
  const player = fixture.players.find((p) => p.slug === slug);
  if (!open)
    return (
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        Add a missing event
      </Button>
    );
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!player) return;
    const event = {
      m: Number(minute),
      t: type,
      c: player.club,
      p: player.slug,
      v: eventPoints(type, player.position),
    };
    if (await onAdd(event, reason)) {
      setOpen(false);
      setReason("");
    }
  }
  return (
    <form
      onSubmit={(e) => void submit(e)}
      className="grid gap-3 rounded-xl border border-border p-3 text-sm font-medium sm:grid-cols-3"
    >
      <label>
        Event
        <select
          value={type}
          onChange={(e) => setType(e.target.value as ArenaEventType)}
          className={field}
        >
          {Object.entries(EVENTS).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Player
        <select value={slug} onChange={(e) => setSlug(e.target.value)} required className={field}>
          <option value="">Choose a player</option>
          {[fixture.home, fixture.away].map((club) => (
            <optgroup key={club} label={clubs[club]}>
              {fixture.players
                .filter((p) => p.club === club)
                .map((p) => (
                  <option key={p.slug} value={p.slug}>
                    {p.name} ({p.position})
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </label>
      <label>
        Minute
        <Input
          type="number"
          min={1}
          max={90}
          value={minute}
          onChange={(e) => setMinute(e.target.value)}
          required
          className="mt-1 h-11 rounded-xl"
        />
      </label>
      <label className="sm:col-span-3">
        Reason (players see this)
        <Input
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          minLength={5}
          maxLength={200}
          required
          className="mt-1 h-11 rounded-xl"
        />
      </label>
      <div className="flex flex-wrap items-center gap-2 sm:col-span-3">
        <Button type="submit" size="sm" disabled={busy || !player}>
          Add it{player ? ` (${signed(eventPoints(type, player.position))} points)` : ""}
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
