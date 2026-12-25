import { useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useAsync } from "@/hooks/use-async";
import { ARENA_LAUNCH_TARGET, arenaRpc } from "@/lib/fantasy-access";
import {
  ARENA_ADMIN_BADGES,
  historyLine,
  type ArenaHistoryRow,
  fromSast,
  toSast,
} from "@/lib/fantasy-admin";
import type { RoundKind } from "@/lib/fantasy-arena";
import { ARENA_SPORTS, type ArenaSport } from "@/lib/fantasy-rules";
import { formatTime } from "@/lib/format";
import { supabase } from "@/integrations/supabase/client";

interface Season {
  sport: ArenaSport;
  state: "off" | "admins" | "on";
  season: number | null;
  rounds: number | null;
  played: number | null;
  first_at: string | null;
  last_at: string | null;
  members_played: boolean;
  results: number;
  no_portrait: number;
}
interface Upcoming {
  id: string;
  sport: ArenaSport;
  kind: RoundKind;
  season: number | null;
  number: number;
  locks_at: string;
  joined: number;
}
interface Club {
  slug: string;
  sport: ArenaSport;
  name: string;
  code: string;
  city: string;
}
interface Player {
  slug: string;
  club: string;
  name: string;
  position: string;
  price: number;
  shirt: number;
  portrait: boolean;
  picked: number;
}
interface Squad {
  user_id: string;
  username: string;
  name: string;
  sport: ArenaSport;
  players: string[];
  captain: string;
  updated_at: string;
  can_play: boolean;
  played: number;
}
interface Manage {
  sprints: boolean;
  cups: boolean;
  open: boolean;
  reach: { everyone: number; squads: number };
  weekly_predictors: number;
  seasons: Season[];
  upcoming: Upcoming[];
  clubs: Club[];
  players: Player[];
  squads: Squad[];
  blocked: { username: string; name: string; reason: string; at: string }[];
  badges: Record<string, number>;
  leagues: { id: string; name: string; on: boolean; since: string; members: number }[];
  legal: { id: string; title: string; status: string; priority: string }[];
  history: ArenaHistoryRow[];
}

const SPORT: Record<ArenaSport, string> = {
  soccer: "Football",
  rugby: "Rugby",
  basketball: "Basketball",
};
const KIND: Record<RoundKind, string> = { league: "Round", sprint: "Sprint", cup: "Cup" };
const LEGAL: Record<string, string> = {
  open: "Not sent yet",
  sent_to_counsel: "With counsel",
  in_review: "In review",
  approved: "Approved",
  changes_required: "Changes needed",
  not_needed: "Not needed",
};
const ERRORS: Record<string, string> = {
  bad_time: "Pick a time a few minutes from now or later, within 60 days.",
  round_playing: "A round is playing. Try again when it has finished.",
  round_started: "That has already started, so it can't be changed.",
  round_order: "That time clashes with the round before or after it.",
  round_not_found: "That is no longer there. Refresh and look again.",
  members_played: "Members have played this sport, so its results can't be cleared.",
  reason_length: "Write a reason of 5 to 200 characters. The member sees it.",
  member_not_found: "No member has that username.",
  ai_profile: "That is an AI profile. AI profiles do not take part.",
  is_admin: "Admins always have access.",
  squad_not_found: "That squad is already gone.",
  badge_unchanged: "Nothing changed: check whether they already have it.",
  league_not_found: "That league is not in the Arena.",
  message_length: "Write a title of 3 to 80 characters and a message of 10 to 400.",
  club_invalid: "Check the name, the city and the short code (2 to 4 letters).",
  player_invalid: "Check the name, the price (1 to 60) and the shirt number (0 to 99).",
  shirt_taken: "Another player at that club wears that number.",
  not_admin: "Confirm your two-factor sign-in and try again.",
};
const problem = (e: unknown) =>
  ERRORS[(e as { message?: string })?.message ?? ""] ?? "That did not work. Please try again.";
const when = (iso: string) =>
  `${new Date(iso).toLocaleDateString("en-ZA", { timeZone: "Africa/Johannesburg", weekday: "short", day: "numeric", month: "short" })}, ${formatTime(iso)}`;
const field =
  "mt-1 block h-11 w-full rounded-xl border border-input bg-background px-3 text-sm font-normal";
const none =
  "rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground" as const;
const row = "flex flex-wrap items-center justify-between gap-3 py-3";

type Run = (fn: string, args: Record<string, unknown>, done: string) => Promise<boolean>;

/** Admin > Fantasy Arena: launch checks, seasons and dates, members, clubs and players, messages, and who changed what. */
export function FantasyArenaManageAdmin() {
  const [tick, setTick] = useState(0);
  const [busy, setBusy] = useState(false);
  const { data, failed } = useAsync(() => arenaRpc<Manage>("fantasy_admin_manage"), [tick]);
  const refresh = () => setTick((n) => n + 1);
  const run: Run = async (fn, args, done) => {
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
  };

  if (failed)
    return (
      <p role="alert" className="card-surface p-5 text-sm text-destructive">
        Could not load the rest of the Fantasy Arena controls. Confirm your two-factor sign-in and
        refresh.
      </p>
    );
  if (!data) return <div className="puntr-shimmer h-64 rounded-xl" aria-hidden />;
  const shared = { data, busy, run };
  return (
    <>
      <LaunchChecks data={data} onChange={refresh} />
      <Seasons {...shared} />
      <Members {...shared} />
      <ClubsAndPlayers {...shared} />
      <Message data={data} busy={busy} onSent={refresh} />
      <Panel title="What admins changed" note="The last 40 changes in Fantasy Arena, newest first.">
        {data.history.length === 0 ? (
          <p className={none}>Nothing yet.</p>
        ) : (
          <ul className="divide-y divide-border text-sm">
            {data.history.map((h) => (
              <li key={h.id} className="py-2">
                {historyLine(h)}
                <span className="block text-xs text-muted-foreground">
                  {when(h.at)}, @{h.by ?? "deleted admin"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}

function Panel({
  title,
  note,
  open,
  children,
}: {
  title: string;
  note: string;
  open?: boolean;
  children: ReactNode;
}) {
  return (
    <details className="card-surface p-5" open={open}>
      <summary className="min-h-11 cursor-pointer text-xl font-bold">{title}</summary>
      <p className="mt-1 max-w-xl text-sm text-muted-foreground">{note}</p>
      <div className="mt-4 space-y-5">{children}</div>
    </details>
  );
}

function LaunchChecks({ data, onChange }: { data: Manage; onChange: () => void }) {
  const [busy, setBusy] = useState(false);
  async function setLegal(id: string, status: string) {
    setBusy(true);
    const settled = status === "approved" || status === "not_needed";
    const { error } = await supabase
      .from("legal_review_items")
      .update({ status, resolved_at: settled ? new Date().toISOString() : null })
      .eq("id", id);
    setBusy(false);
    if (error) toast.error("That did not work. Please try again.");
    else onChange();
  }
  const running = data.seasons.filter((s) => s.state !== "off");
  const checks: [string, boolean, string][] = [
    [
      "Weekly active predictors",
      data.weekly_predictors >= ARENA_LAUNCH_TARGET,
      `${data.weekly_predictors} of ${ARENA_LAUNCH_TARGET}, the target you set`,
    ],
    ...running.map((s): [string, boolean, string] => [
      `${SPORT[s.sport]} portraits`,
      s.no_portrait === 0,
      s.no_portrait === 0
        ? "Every player has one"
        : `${s.no_portrait} players show a club shirt instead`,
    ]),
    ...running.map((s): [string, boolean, string] => [
      `${SPORT[s.sport]} season`,
      s.season !== null,
      s.season === null || !s.first_at
        ? "No dates yet"
        : `Season ${s.season}, round 1 ${when(s.first_at)}`,
    ]),
  ];
  return (
    <Panel
      title="Before you open to everyone"
      note="Nothing here blocks the launch switch under Who can play. It shows what is not settled yet."
      open={!data.open}
    >
      <ul className="grid gap-3 sm:grid-cols-2">
        {checks.map(([label, ready, detail]) => (
          <li
            key={label}
            className="flex items-start justify-between gap-3 rounded-xl border border-border p-3"
          >
            <div>
              <p className="text-sm font-semibold">{label}</p>
              <p className="text-xs text-muted-foreground">{detail}</p>
            </div>
            <Badge variant={ready ? "secondary" : "outline"}>{ready ? "Ready" : "Not yet"}</Badge>
          </li>
        ))}
      </ul>
      <div>
        <p className="text-sm font-semibold">Questions for counsel</p>
        <ul className="divide-y divide-border">
          {data.legal.map((i) => (
            <li key={i.id} className={row}>
              <span className="min-w-0 flex-1 text-sm">{i.title}</span>
              <select
                value={i.status}
                disabled={busy}
                aria-label={`Status: ${i.title}`}
                onChange={(e) => void setLegal(i.id, e.target.value)}
                className="h-11 rounded-xl border border-input bg-background px-3 text-sm"
              >
                {Object.entries(LEGAL).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </li>
          ))}
        </ul>
      </div>
    </Panel>
  );
}

function Seasons({ data, busy, run }: { data: Manage; busy: boolean; run: Run }) {
  const [moving, setMoving] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const listed = all ? data.upcoming : data.upcoming.slice(0, 6);
  return (
    <Panel
      title="Seasons and dates"
      note="A season is ten daily rounds. Times are South African time. Football can be paused while you set its dates."
      open
    >
      <div className="grid gap-3 sm:grid-cols-2">
        {(
          [
            ["sprint", "Sprints", "Quick rounds through the day", data.sprints],
            ["cup", "Kasi Knockout Cup", "Eight squads, football only", data.cups],
          ] as const
        ).map(([kind, name, detail, on]) => (
          <div
            key={kind}
            className="flex items-center justify-between gap-3 rounded-xl border border-border p-3"
          >
            <div>
              <p className="text-sm font-semibold">{name}</p>
              <p className="text-xs text-muted-foreground">
                {on ? detail : "Off: nobody new can join"}
              </p>
            </div>
            <Switch
              checked={on}
              disabled={busy}
              aria-label={`${name} on or off`}
              onCheckedChange={(next) =>
                void run(
                  "fantasy_admin_set_contest",
                  { p_kind: kind, p_on: next },
                  next
                    ? `${name}: on.`
                    : `${name}: off. Contests people already joined still play.`,
                )
              }
            />
          </div>
        ))}
      </div>

      <ul className="space-y-3">
        {data.seasons.map((s) => (
          <SeasonCard key={s.sport} season={s} busy={busy} run={run} />
        ))}
      </ul>

      <div>
        <p className="text-sm font-semibold">Coming up</p>
        {data.upcoming.length === 0 ? (
          <p className={`${none} mt-2`}>Nothing is planned.</p>
        ) : (
          <ul className="divide-y divide-border">
            {listed.map((r) => {
              const name = `${SPORT[r.sport]} ${KIND[r.kind].toLowerCase()} ${r.number}`;
              return (
                <li key={r.id} className="py-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold">
                        {name}
                        {r.season ? `, season ${r.season}` : ""}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {when(r.locks_at)}
                        {r.kind !== "league" && ` · ${r.joined} joined`}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        aria-expanded={moving === r.id}
                        onClick={() => setMoving(moving === r.id ? null : r.id)}
                      >
                        Move
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => {
                          if (
                            window.confirm(
                              r.kind === "league"
                                ? `Call off ${name}? The other rounds keep their dates.`
                                : `Call off ${name}? Everyone who joined is told.`,
                            )
                          )
                            void run(
                              "fantasy_admin_cancel_round",
                              { p_round: r.id },
                              `${name} is called off.`,
                            );
                        }}
                      >
                        Call off
                      </Button>
                    </div>
                  </div>
                  {moving === r.id && (
                    <MoveRound
                      round={r}
                      busy={busy}
                      onMove={async (at, rest) => {
                        if (
                          await run(
                            "fantasy_admin_move_round",
                            { p_round: r.id, p_at: at, p_rest: rest },
                            `${name} now starts ${when(at)}.`,
                          )
                        )
                          setMoving(null);
                      }}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {data.upcoming.length > 6 && (
          <Button size="sm" variant="outline" onClick={() => setAll(!all)}>
            {all ? "Show fewer" : `Show all ${data.upcoming.length}`}
          </Button>
        )}
      </div>
    </Panel>
  );
}

function SeasonCard({ season: s, busy, run }: { season: Season; busy: boolean; run: Run }) {
  const [at, setAt] = useState("");
  const [clear, setClear] = useState(false);
  const tests = s.results > 0 && !s.members_played;
  async function start(event: FormEvent) {
    event.preventDefault();
    const first = fromSast(at);
    if (!first) return;
    if (
      window.confirm(
        `Start a new ${SPORT[s.sport].toLowerCase()} season on ${when(first)}?${s.season ? " Rounds that have not started are dropped." : ""}${clear && tests ? " Test results are cleared." : ""}`,
      ) &&
      (await run(
        "fantasy_admin_start_season",
        { p_sport: s.sport, p_first: first, p_clear_tests: clear && tests },
        `New ${SPORT[s.sport].toLowerCase()} season: round 1 is ${when(first)}.`,
      ))
    )
      setAt("");
  }
  return (
    <li className="space-y-3 rounded-xl border border-border p-4">
      <div>
        <p className="text-sm font-semibold">
          {SPORT[s.sport]}{" "}
          <Badge variant="secondary">
            {s.state === "off"
              ? s.sport === "soccer"
                ? "Paused"
                : "Off"
              : s.state === "admins"
                ? "Admins only"
                : "Running"}
          </Badge>
        </p>
        <p className="text-xs text-muted-foreground">
          {s.season && s.first_at && s.last_at
            ? `Season ${s.season}: ${s.played} of ${s.rounds} rounds played, ${when(s.first_at)} to ${when(s.last_at)}.`
            : "No season yet."}
          {tests && ` ${s.results} test results, played by admins only.`}
        </p>
      </div>
      <form onSubmit={(e) => void start(e)} className="flex flex-wrap items-end gap-2">
        <label className="min-w-0 flex-1 basis-40 text-sm font-medium sm:max-w-xs">
          Round 1 of a new season
          <input
            type="datetime-local"
            value={at}
            onChange={(e) => setAt(e.target.value)}
            className={field}
          />
        </label>
        <Button type="submit" className="h-11" disabled={busy || !at}>
          Start new season
        </Button>
      </form>
      {tests && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={clear}
              onChange={(e) => setClear(e.target.checked)}
              className="size-5 rounded accent-primary"
            />
            Clear test results when it starts
          </label>
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => {
              if (
                window.confirm(
                  `Clear every ${SPORT[s.sport].toLowerCase()} result now? Only admins have played. This can't be undone.`,
                )
              )
                void run(
                  "fantasy_admin_clear_tests",
                  { p_sport: s.sport },
                  `${SPORT[s.sport]} test results are cleared.`,
                );
            }}
          >
            Clear them now
          </Button>
        </div>
      )}
    </li>
  );
}

function MoveRound({
  round,
  busy,
  onMove,
}: {
  round: Upcoming;
  busy: boolean;
  onMove: (at: string, rest: boolean) => Promise<void>;
}) {
  const [at, setAt] = useState(toSast(round.locks_at));
  const [rest, setRest] = useState(true);
  const league = round.kind === "league";
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const next = fromSast(at);
        if (next) void onMove(next, league && rest);
      }}
      className="mt-3 flex flex-wrap items-end gap-3 rounded-xl bg-muted/50 p-3"
    >
      <label className="min-w-0 flex-1 basis-40 text-sm font-medium sm:max-w-xs">
        New start
        <input
          type="datetime-local"
          value={at}
          onChange={(e) => setAt(e.target.value)}
          className={field}
        />
      </label>
      {league && (
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={rest}
            onChange={(e) => setRest(e.target.checked)}
            className="size-5 rounded accent-primary"
          />
          Move the later rounds too
        </label>
      )}
      <Button type="submit" className="h-11" disabled={busy || !at}>
        Save
      </Button>
    </form>
  );
}

function Members({ data, busy, run }: { data: Manage; busy: boolean; run: Run }) {
  const [find, setFind] = useState("");
  const [name, setName] = useState("");
  const [reason, setReason] = useState("");
  const [who, setWho] = useState("");
  const [badge, setBadge] = useState<string>(ARENA_ADMIN_BADGES[0][0]);
  const players = new Map(data.players.map((p) => [p.slug, p.name]));
  const wanted = find.trim().replace(/^@/, "").toLowerCase();
  const squads = data.squads.filter(
    (s) => !wanted || `${s.username} ${s.name}`.toLowerCase().includes(wanted),
  );
  const setBadgeFor = async (on: boolean) => {
    if (
      await run(
        "fantasy_admin_set_badge",
        { p_username: who, p_badge: badge, p_on: on },
        on ? "Badge given." : "Badge taken back.",
      )
    )
      setWho("");
  };
  return (
    <Panel
      title="Squads, badges and leagues"
      note="Removing a squad or keeping someone out tells that member, with your reason. Results already played stay."
    >
      <div className="space-y-2">
        <label className="block text-sm font-semibold sm:max-w-xs">
          Saved squads ({data.squads.length})
          <Input
            value={find}
            onChange={(e) => setFind(e.target.value)}
            placeholder="Find a member"
            className="mt-1"
          />
        </label>
        {squads.length === 0 ? (
          <p className={none}>{data.squads.length ? "No match." : "No squads saved yet."}</p>
        ) : (
          <ul className="max-h-[420px] divide-y divide-border overflow-y-auto">
            {squads.map((s) => (
              <li key={`${s.user_id}-${s.sport}`} className={row}>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">
                    {s.name}{" "}
                    <span className="font-normal text-muted-foreground">@{s.username}</span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {SPORT[s.sport]} ·{" "}
                    {s.players
                      .map((p) => `${players.get(p) ?? p}${p === s.captain ? " (captain)" : ""}`)
                      .join(", ")}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {s.played} played · saved {when(s.updated_at)}
                    {!s.can_play && " · cannot play right now"}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => {
                    const why = window.prompt(
                      `Remove @${s.username}'s ${SPORT[s.sport].toLowerCase()} squad? Write the reason. They see it.`,
                    );
                    if (why !== null)
                      void run(
                        "fantasy_admin_remove_squad",
                        { p_user: s.user_id, p_sport: s.sport, p_reason: why },
                        "Squad removed. The member has been told.",
                      );
                  }}
                >
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <form
        className="space-y-3 rounded-xl border border-border p-4"
        onSubmit={(e) => {
          e.preventDefault();
          void run(
            "fantasy_admin_set_block",
            { p_username: name, p_on: true, p_reason: reason },
            "They can't play the Arena now, and have been told why.",
          ).then((ok) => {
            if (ok) {
              setName("");
              setReason("");
            }
          });
        }}
      >
        <p className="text-sm font-semibold">Keep a member out of the Arena</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium">
            Username
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="@username"
              autoComplete="off"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium">
            Reason, which they see
            <Input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={200}
              className="mt-1"
            />
          </label>
        </div>
        <Button
          type="submit"
          size="sm"
          variant="outline"
          disabled={busy || !name.trim() || reason.trim().length < 5}
        >
          Keep out
        </Button>
        {data.blocked.length > 0 && (
          <ul className="divide-y divide-border">
            {data.blocked.map((b) => (
              <li key={b.username} className={row}>
                <p className="min-w-0 flex-1 text-sm">
                  <span className="font-semibold">@{b.username}</span> since {when(b.at)}.{" "}
                  {b.reason}
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() =>
                    void run(
                      "fantasy_admin_set_block",
                      { p_username: b.username, p_on: false },
                      `@${b.username} can play again.`,
                    )
                  }
                >
                  Let back in
                </Button>
              </li>
            ))}
          </ul>
        )}
      </form>

      <div className="space-y-3 rounded-xl border border-border p-4">
        <p className="text-sm font-semibold">Badges</p>
        <ul className="flex flex-wrap gap-2 text-xs">
          {ARENA_ADMIN_BADGES.map(([key, label]) => (
            <li key={key} className="rounded-full bg-muted px-3 py-1.5">
              {label} <span className="font-bold tnum">{data.badges[key] ?? 0}</span>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap items-end gap-2">
          <label className="min-w-0 flex-1 basis-40 text-sm font-medium">
            Username
            <Input
              value={who}
              onChange={(e) => setWho(e.target.value)}
              placeholder="@username"
              autoComplete="off"
              className="mt-1"
            />
          </label>
          <label className="min-w-0 flex-1 basis-40 text-sm font-medium">
            Badge
            <select value={badge} onChange={(e) => setBadge(e.target.value)} className={field}>
              {ARENA_ADMIN_BADGES.map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <Button disabled={busy || !who.trim()} onClick={() => void setBadgeFor(true)}>
            Give
          </Button>
          <Button
            variant="outline"
            disabled={busy || !who.trim()}
            onClick={() => void setBadgeFor(false)}
          >
            Take back
          </Button>
        </div>
      </div>

      <div>
        <p className="text-sm font-semibold">Mini-Leagues playing in the Arena</p>
        {data.leagues.length === 0 ? (
          <p className={`${none} mt-2`}>No captain has switched the Arena on yet.</p>
        ) : (
          <ul className="divide-y divide-border">
            {data.leagues.map((l) => (
              <li key={l.id} className={row}>
                <p className="min-w-0 flex-1 text-sm">
                  <span className="font-semibold">{l.name}</span>{" "}
                  <span className="text-muted-foreground">
                    {l.members} {l.members === 1 ? "member" : "members"}, since {when(l.since)}
                  </span>
                </p>
                <Switch
                  checked={l.on}
                  disabled={busy}
                  aria-label={`Fantasy Arena in ${l.name}`}
                  onCheckedChange={(on) =>
                    void run(
                      "fantasy_admin_set_league",
                      { p_league: l.id, p_on: on },
                      `${l.name}: Arena ${on ? "on" : "off"}.`,
                    )
                  }
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </Panel>
  );
}

function ClubsAndPlayers({ data, busy, run }: { data: Manage; busy: boolean; run: Run }) {
  const [slug, setSlug] = useState(data.clubs[0]?.slug ?? "");
  const club = data.clubs.find((c) => c.slug === slug);
  return (
    <Panel
      title="Clubs and players"
      note="Change names, prices and shirt numbers. A new price counts the next time someone saves a squad. Badges, kits and portraits are drawn, so those change with a release."
    >
      <label className="block text-sm font-medium sm:max-w-xs">
        Club
        <select value={slug} onChange={(e) => setSlug(e.target.value)} className={field}>
          {ARENA_SPORTS.map((s) => (
            <optgroup key={s} label={SPORT[s]}>
              {data.clubs
                .filter((c) => c.sport === s)
                .map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </label>
      {club && (
        <>
          <ClubForm key={club.slug} club={club} busy={busy} run={run} />
          <ul className="space-y-3">
            {data.players
              .filter((p) => p.club === club.slug)
              .map((p) => (
                <PlayerForm key={p.slug} player={p} busy={busy} run={run} />
              ))}
          </ul>
        </>
      )}
    </Panel>
  );
}

function ClubForm({ club, busy, run }: { club: Club; busy: boolean; run: Run }) {
  const [name, setName] = useState(club.name);
  const [code, setCode] = useState(club.code);
  const [city, setCity] = useState(club.city);
  const same = name === club.name && code === club.code && city === club.city;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void run(
          "fantasy_admin_set_club",
          { p_slug: club.slug, p_name: name, p_code: code, p_city: city },
          "Club saved.",
        );
      }}
      className="grid grid-cols-2 items-end gap-3 rounded-xl bg-muted/50 p-3 sm:grid-cols-[2fr_1fr_2fr_auto]"
    >
      <label className="col-span-2 text-xs font-medium sm:col-span-1">
        Club name
        <Input value={name} onChange={(e) => setName(e.target.value)} className="mt-1" />
      </label>
      <label className="text-xs font-medium">
        Short code
        <Input value={code} onChange={(e) => setCode(e.target.value)} className="mt-1" />
      </label>
      <label className="text-xs font-medium">
        City
        <Input value={city} onChange={(e) => setCity(e.target.value)} className="mt-1" />
      </label>
      <Button type="submit" disabled={busy || same}>
        Save
      </Button>
    </form>
  );
}

function PlayerForm({ player: p, busy, run }: { player: Player; busy: boolean; run: Run }) {
  const [name, setName] = useState(p.name);
  const [price, setPrice] = useState(String(p.price));
  const [shirt, setShirt] = useState(String(p.shirt));
  const same = name === p.name && price === String(p.price) && shirt === String(p.shirt);
  return (
    <li className="rounded-xl border border-border p-3">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void run(
            "fantasy_admin_set_player",
            { p_slug: p.slug, p_name: name, p_price: Number(price), p_shirt: Number(shirt) },
            "Player saved.",
          );
        }}
        className="grid grid-cols-[1fr_1fr_auto] items-end gap-3 sm:grid-cols-[2fr_1fr_1fr_auto]"
      >
        <label className="col-span-3 text-xs font-medium sm:col-span-1">
          {p.position} · {p.picked} {p.picked === 1 ? "squad" : "squads"}
          {!p.portrait && " · no portrait yet"}
          <Input value={name} onChange={(e) => setName(e.target.value)} className="mt-1" />
        </label>
        <label className="text-xs font-medium">
          Price
          <Input
            type="number"
            min={1}
            max={60}
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            className="mt-1"
          />
        </label>
        <label className="text-xs font-medium">
          Shirt
          <Input
            type="number"
            min={0}
            max={99}
            value={shirt}
            onChange={(e) => setShirt(e.target.value)}
            className="mt-1"
          />
        </label>
        <Button type="submit" disabled={busy || same || !price || shirt === ""}>
          Save
        </Button>
      </form>
    </li>
  );
}

function Message({ data, busy, onSent }: { data: Manage; busy: boolean; onSent: () => void }) {
  const [to, setTo] = useState<"everyone" | "squads">("squads");
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const count = data.reach[to];
  const ready = title.trim().length >= 3 && message.trim().length >= 10 && count > 0;
  async function send(event: FormEvent) {
    event.preventDefault();
    if (
      !window.confirm(
        `Send "${title.trim()}" to ${count} ${count === 1 ? "member" : "members"} now? It can't be taken back here.`,
      )
    )
      return;
    setSending(true);
    try {
      const sent = await arenaRpc<number>("fantasy_admin_message", {
        p_to: to,
        p_title: title,
        p_message: message,
      });
      toast.success(`Sent to ${sent} ${sent === 1 ? "member" : "members"}.`);
      setTitle("");
      setMessage("");
      onSent();
    } catch (e) {
      toast.error(problem(e));
    } finally {
      setSending(false);
    }
  }
  return (
    <Panel
      title="Message players"
      note="Goes to their notifications inside Puntr and links to the Arena. No email or push. Use it for news about the game, like a paused round."
    >
      <form onSubmit={(e) => void send(e)} className="space-y-3">
        <label className="block text-sm font-medium sm:max-w-xs">
          Send to
          <select
            value={to}
            onChange={(e) => setTo(e.target.value as "everyone" | "squads")}
            className={field}
          >
            <option value="squads">Members with a squad ({data.reach.squads})</option>
            <option value="everyone">Everyone who can play ({data.reach.everyone})</option>
          </select>
        </label>
        <label className="block text-sm font-medium">
          Title
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={80}
            className="mt-1"
          />
        </label>
        <label className="block text-sm font-medium">
          Message
          <Textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            maxLength={400}
            rows={3}
            className="mt-1"
          />
        </label>
        <Button type="submit" disabled={busy || sending || !ready}>
          Send to {count} {count === 1 ? "member" : "members"}
        </Button>
      </form>
    </Panel>
  );
}
