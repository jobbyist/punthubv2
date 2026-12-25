import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAsync } from "@/hooks/use-async";
import { arenaRpc } from "@/lib/fantasy-access";
import { readArena, type FeedEvent, type ReportStatus, type RoundKind } from "@/lib/fantasy-arena";
import {
  BASKETBALL_RULES_VERSION,
  BASKETBALL_SCORING,
  eventPoints,
  MATCH_LENGTH,
  MAX_PER_CLUB,
  RUGBY_RULES_VERSION,
  RUGBY_SCORING,
  SCORING,
  SOCCER_RULES_VERSION,
  SQUAD_BUDGET,
  SQUAD_SIZE,
  STEPS_A_MINUTE,
  type ArenaEventType,
  type ArenaPosition,
  type ArenaSport,
} from "@/lib/fantasy-rules";
import { formatTime } from "@/lib/format";

type SportState = "off" | "admins" | "on";
type NewSport = Exclude<ArenaSport, "soccer">;

interface Overview {
  needs_engine: boolean;
  paused: boolean;
  squads: number;
  played_7d: number;
  next_at: string | null;
  /** Missing until the database knows about more than football. */
  sports?: {
    sport: ArenaSport;
    state: SportState;
    clubs: number;
    players: number;
    next_at: string | null;
  }[];
  rounds: {
    id: string;
    sport?: ArenaSport;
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
    sport?: ArenaSport;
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
  sport?: ArenaSport;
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
const SPORT: Record<ArenaSport, string> = {
  soccer: "Football",
  rugby: "Rugby",
  basketball: "Basketball",
};
const DAILY: Record<NewSport, string> = { rugby: "18:00", basketball: "21:00" };
const STATE: Record<SportState, string> = { off: "Off", admins: "Admins only", on: "Running" };
/** "Round 3", or "Rugby round 3" for the newer sports. */
const contest = (r: { sport?: ArenaSport; kind: RoundKind; number: number }) =>
  `${r.sport && r.sport !== "soccer" ? `${SPORT[r.sport]} ${KIND[r.kind].toLowerCase()}` : KIND[r.kind]} ${r.number}`;
const STATUS = { open: "Not started", locked: "Playing", final: "Finished" } as const;
/** What an admin can add to or take out of a match. Appearances and substitutions are left alone. */
const EVENTS: Record<ArenaSport, Partial<Record<ArenaEventType, string>>> = {
  soccer: {
    goal: "Goal",
    assist: "Assist",
    clean_sheet: "Clean sheet",
    saves: "Three saves",
    yellow: "Yellow card",
    red: "Red card",
    own_goal: "Own goal",
  },
  rugby: {
    try: "Try",
    assist: "Setting up a try",
    conversion: "Conversion",
    penalty: "Penalty kick",
    drop_goal: "Drop goal",
    won_back: "Ball won back",
    tackle: "Tackle",
    metres: "Ten metres carried",
    yellow: "Yellow card",
    red: "Red card",
  },
  basketball: {
    two: "Two-pointer",
    three: "Three-pointer",
    free_throw: "Free throw",
    assist: "Assist",
    rebound: "Rebound",
    steal: "Steal",
    block: "Blocked shot",
    lost: "Lost the ball",
  },
};
/** Clock steps in one minute: basketball is played in steps of ten seconds. */
const steps = (sport: ArenaSport) => (sport === "basketball" ? STEPS_A_MINUTE : 1);
const minuteOf = (m: number, sport: ArenaSport) => Math.ceil(m / steps(sport));
const RUGBY_LINES: [string, number][] = [
  ["Try", RUGBY_SCORING.try],
  ["Setting up a try", RUGBY_SCORING.assist],
  ["Ball won back", RUGBY_SCORING.won_back],
  ["Penalty kick", RUGBY_SCORING.penalty],
  ["Drop goal", RUGBY_SCORING.drop_goal],
  ["Conversion", RUGBY_SCORING.conversion],
  ["Tackle", RUGBY_SCORING.tackle],
  ["Every 10 metres carried", RUGBY_SCORING.metres],
  ["Yellow card", RUGBY_SCORING.yellow],
  ["Red card", RUGBY_SCORING.red],
];
const BASKETBALL_LINES: [string, number][] = [
  ["Each point scored", BASKETBALL_SCORING.point],
  ["Three-pointer, extra", BASKETBALL_SCORING.three_extra],
  ["Steal", BASKETBALL_SCORING.steal],
  ["Blocked shot", BASKETBALL_SCORING.block],
  ["Assist", BASKETBALL_SCORING.assist],
  ["Rebound", BASKETBALL_SCORING.rebound],
  ["Losing the ball", BASKETBALL_SCORING.lost],
];
const ERRORS: Record<string, string> = {
  arena_paused: "That sport is paused or off. Start it first.",
  cup_stands: "A cup result stands, because the next cup round is drawn from it.",
  round_not_final: "Wait until the round has finished.",
  reason_length: "Write at least 5 characters. Players see what you write.",
  event_not_found: "That event is no longer there. Refresh and look again.",
  event_invalid: "Check the player, the minute and the event.",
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
  const newSports = (data.sports ?? []).filter(
    (s): s is typeof s & { sport: NewSport } => s.sport !== "soccer",
  );
  const setSport = (sport: NewSport, state: SportState) =>
    void run(
      "fantasy_admin_set_sport",
      { p_sport: sport, p_state: state },
      state === "off"
        ? `${SPORT[sport]} is off. Matches under way will finish.`
        : state === "admins"
          ? `${SPORT[sport]} is on for admins only.`
          : `${SPORT[sport]} is open to everyone in the Arena.`,
    );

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
          {newSports.map((s) => (
            <div
              key={s.sport}
              className="flex flex-wrap items-center justify-between gap-3 border-t border-border p-4"
            >
              <div>
                <p className="text-sm font-semibold">
                  {SPORT[s.sport]} <Badge variant="secondary">{STATE[s.state]}</Badge>
                </p>
                <p className="mt-0.5 max-w-xl text-xs text-muted-foreground">
                  Daily round {DAILY[s.sport]}. {s.clubs} clubs, {s.players} players.{" "}
                  {s.state === "off"
                    ? "Switch it on to play it with admins only first."
                    : s.state === "admins"
                      ? "Members can't see it yet. Test rounds are cleared when you open it."
                      : "Switching it off lets matches under way finish and stops new rounds."}
                </p>
              </div>
              <div className="flex items-center gap-3">
                {s.state === "admins" && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => {
                      if (
                        window.confirm(
                          `Open ${SPORT[s.sport].toLowerCase()} to everyone who can play the Arena?`,
                        )
                      )
                        setSport(s.sport, "on");
                    }}
                  >
                    Open to members
                  </Button>
                )}
                <Switch
                  checked={s.state !== "off"}
                  disabled={busy}
                  aria-label={`${SPORT[s.sport]} on or off`}
                  onCheckedChange={(on) => {
                    if (on) setSport(s.sport, "admins");
                    else if (
                      s.state === "admins" ||
                      window.confirm(`Switch ${SPORT[s.sport].toLowerCase()} off for everyone?`)
                    )
                      setSport(s.sport, "off");
                  }}
                />
              </div>
            </div>
          ))}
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
          {newSports
            .filter((s) => s.state !== "off")
            .map((s) => (
              <Button
                key={s.sport}
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() =>
                  void run(
                    "fantasy_admin_quick_sprint",
                    { p_sport: s.sport },
                    `Test ${s.sport} sprint kicks off in two minutes.`,
                  )
                }
              >
                Start a test {s.sport} sprint
              </Button>
            ))}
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
                      {contest(r)}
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
                  {r.name} @{r.username} · {contest(r)} · {when(r.at)}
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
      {newSports.length > 0 && (
        <>
          <SportRules
            title="Rugby rules"
            version={RUGBY_RULES_VERSION}
            shape="two forwards, two backs and one of either"
            lines={RUGBY_LINES}
          />
          <SportRules
            title="Basketball rules"
            version={BASKETBALL_RULES_VERSION}
            shape="two guards, two forwards and a centre"
            lines={BASKETBALL_LINES}
          />
        </>
      )}
    </>
  );
}

function SportRules({
  title,
  version,
  shape,
  lines,
}: {
  title: string;
  version: string;
  shape: string;
  lines: [string, number][];
}) {
  return (
    <details className="card-surface p-5">
      <summary className="min-h-11 cursor-pointer text-xl font-bold">{title}</summary>
      <p className="mt-2 text-sm text-muted-foreground">
        Rules version {version}. {SQUAD_SIZE} players: {shape}. At most {MAX_PER_CLUB} from one
        club, budget {SQUAD_BUDGET}, captain counts double.
      </p>
      <ul className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
        {lines.map(([what, points]) => (
          <li key={what} className="flex justify-between gap-3 border-b border-border py-1.5">
            <span>{what}</span>
            <span className="whitespace-nowrap font-bold tnum">{signed(points)}</span>
          </li>
        ))}
      </ul>
    </details>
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
  const sport = data.sport ?? "soccer";
  const events = EVENTS[sport];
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
          ? sport === "soccer"
            ? "A correction changes the score, everyone's points, places, head to head and the season table. Players see it with your reason. Clean sheets don't change by themselves: correct those too."
            : "A correction changes the score, everyone's points, places and the season table. Players see it with your reason."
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
              <ul className="max-h-[480px] divide-y divide-border overflow-y-auto text-sm">
                {f.events
                  .filter((e) => events[e.t])
                  .map((e, i) => (
                    <li key={i} className="flex items-center gap-x-2 py-1.5 sm:gap-x-3">
                      <span className="w-9 text-muted-foreground tnum">
                        {minuteOf(e.m, sport)}&apos;
                      </span>
                      <span className="min-w-0 flex-1">
                        {events[e.t]}: {names.get(e.p)?.name ?? e.p}{" "}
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
                              `Take out "${events[e.t]}: ${names.get(e.p)?.name}"? Write the reason. Players see it.`,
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
                sport={sport}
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
                {(events[c.event.t] ?? c.event.t).toLowerCase()} ({c.event.p},{" "}
                {minuteOf(c.event.m, sport)}&apos;). {c.reason}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function AddEvent({
  sport,
  fixture,
  clubs,
  busy,
  onAdd,
}: {
  sport: ArenaSport;
  fixture: RoundDetail["fixtures"][number];
  clubs: Record<string, string>;
  busy: boolean;
  onAdd: (event: FeedEvent, reason: string) => Promise<boolean>;
}) {
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<ArenaEventType>(
    sport === "rugby" ? "try" : sport === "basketball" ? "two" : "goal",
  );
  const [slug, setSlug] = useState("");
  const [minute, setMinute] = useState(String(MATCH_LENGTH[sport] / steps(sport) / 2));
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
      m: Number(minute) * steps(sport),
      t: type,
      c: player.club,
      p: player.slug,
      v: eventPoints(type, player.position, sport),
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
          {Object.entries(EVENTS[sport]).map(([k, label]) => (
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
          max={MATCH_LENGTH[sport] / steps(sport)}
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
          Add it{player ? ` (${signed(eventPoints(type, player.position, sport))} points)` : ""}
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
