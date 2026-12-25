import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAsync } from "@/hooks/use-async";
import { arenaRpc } from "@/lib/fantasy-access";

import { pilotProblem, when, type Studio, type StudioPrices } from "./story-studio-admin";

interface Activity {
  payments: {
    user_id: string;
    username: string;
    feature: "arena_episode" | "arena_faceoff";
    ref: string;
    credits: number;
    pro: boolean;
    at: string;
    refunded: boolean;
  }[];
  matches: {
    id: string;
    challenger: string;
    opponent: string | null;
    status: "pending" | "active" | "finished" | "declined" | "cancelled" | "expired";
    moment: number;
    challenger_goals: number;
    opponent_goals: number;
    at: string;
  }[];
  member: {
    user_id: string;
    username: string;
    can_play: boolean;
    points: number;
    free_left: number;
    episodes: {
      id: string;
      season: number;
      number: number;
      title: string;
      full: boolean;
      runs: number;
      finished: boolean;
    }[];
  } | null;
}

const MATCH: Record<Activity["matches"][number]["status"], string> = {
  pending: "Waiting for an answer",
  active: "Playing",
  finished: "Finished",
  declined: "Turned down",
  cancelled: "Cancelled",
  expired: "Not accepted in time",
};
const credits = (n: number) => `${n} ${n === 1 ? "credit" : "credits"}`;

/** Admin > Fantasy Arena: what the pilot costs, who paid, giving credits back, and putting a member right. */
export function PilotMoneyAdmin() {
  const [tick, setTick] = useState(0);
  const [busy, setBusy] = useState(false);
  const [typed, setTyped] = useState("");
  const [member, setMember] = useState("");
  const studio = useAsync(() => arenaRpc<Studio>("fantasy_admin_story"), [tick]);
  const { data, failed } = useAsync(
    () =>
      arenaRpc<Activity>("fantasy_admin_pilot_activity", { p_username: member || null }).catch(
        (e) => {
          if ((e as { message?: string }).message !== "member_not_found") throw e;
          toast.error(pilotProblem(e));
          return arenaRpc<Activity>("fantasy_admin_pilot_activity", { p_username: null });
        },
      ),
    [tick, member],
  );

  async function run(fn: string, args: Record<string, unknown>, done: string) {
    setBusy(true);
    try {
      await arenaRpc(fn, args);
      toast.success(done);
      setTick((n) => n + 1);
    } catch (e) {
      toast.error(pilotProblem(e));
    } finally {
      setBusy(false);
    }
  }
  const askWhy = (question: string) => window.prompt(`${question} The member sees this reason.`);

  if (failed)
    return (
      <p role="alert" className="card-surface p-5 text-sm text-destructive">
        Could not load prices and payments. Confirm your two-factor sign-in and refresh.
      </p>
    );
  if (!data || !studio.data) return <div className="puntr-shimmer h-48 rounded-xl" aria-hidden />;
  const m = data.member;
  return (
    <section className="card-surface space-y-6 p-5" aria-labelledby="pilot-money-title">
      <div>
        <h3 id="pilot-money-title" className="text-xl font-bold">
          Prices, payments and members
        </h3>
        <p className="mt-1 max-w-xl text-sm text-muted-foreground">
          A new price counts from the next payment. Nothing already paid changes.
        </p>
      </div>
      <Prices
        key={JSON.stringify(studio.data.prices)}
        prices={studio.data.prices}
        busy={busy}
        onSave={(p) =>
          void run(
            "fantasy_admin_pilot_prices",
            {
              p_episode: p.episode,
              p_faceoff: p.faceoff,
              p_free_entries: p.free_entries,
              p_open_limit: p.open_limit,
            },
            "Prices saved.",
          )
        }
      />
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          setMember(typed.trim());
        }}
      >
        <label className="min-w-0 flex-1 text-xs font-semibold">
          Find a member
          <Input
            className="mt-1 h-11 rounded-xl"
            placeholder="Username"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
          />
        </label>
        <Button type="submit" variant="outline" className="h-11">
          Show
        </Button>
        {member && (
          <Button
            type="button"
            variant="ghost"
            className="h-11"
            onClick={() => {
              setTyped("");
              setMember("");
            }}
          >
            Everyone
          </Button>
        )}
      </form>
      {m && (
        <div className="space-y-3 rounded-xl border border-border p-4">
          <p className="text-sm">
            <strong>{m.username}</strong> has {m.points} Arena Points to spend and{" "}
            {m.free_left === 1 ? "1 free Face-Off entry" : `${m.free_left} free Face-Off entries`}{" "}
            left.{!m.can_play && " They can't use Fantasy Arena at the moment."}
          </p>
          <ul className="space-y-2">
            {m.episodes.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span>
                  Episode {e.number}: {e.title}{" "}
                  <span className="text-xs text-muted-foreground">
                    {e.finished ? "Finished" : e.runs ? "Started" : "Not started"}.{" "}
                    {e.full ? "Has the full version." : "Free version."}
                  </span>
                </span>
                {!e.full && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy || !m.can_play}
                    onClick={() =>
                      window.confirm(
                        `Give ${m.username} the full version of ${e.title} for free?`,
                      ) &&
                      void run(
                        "fantasy_admin_story_give",
                        { p_user: m.user_id, p_episode: e.id },
                        "They have the full version.",
                      )
                    }
                  >
                    Give the full version
                  </Button>
                )}
              </li>
            ))}
          </ul>
          {[...new Set(m.episodes.filter((e) => e.runs).map((e) => e.season))].map((s) => (
            <Button
              key={s}
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() =>
                window.confirm(
                  `Start season ${s} over for ${m.username}? Their progress, rewards and player skills in it go. They keep what they paid for. This can't be undone.`,
                ) &&
                void run(
                  "fantasy_admin_story_restart",
                  { p_user: m.user_id, p_season: s },
                  "Season started over.",
                )
              }
            >
              Start season {s} over
            </Button>
          ))}
        </div>
      )}
      <div className="space-y-2">
        <h4 className="text-sm font-bold">Payments</h4>
        {data.payments.length ? (
          <ul className="divide-y divide-border rounded-xl border border-border">
            {data.payments.map((p) => (
              <li
                key={`${p.user_id}${p.ref}`}
                className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm"
              >
                <span>
                  <strong>{p.username}</strong>{" "}
                  {p.feature === "arena_episode" ? "Full episode" : "Face-Off entry"},{" "}
                  {credits(p.credits)}
                  {p.pro && " from Puntr Pro"}
                  <span className="block text-xs text-muted-foreground">{when(p.at)}</span>
                </span>
                {p.refunded ? (
                  <Badge variant="secondary">Given back</Badge>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => {
                      const reason = askWhy(
                        `Give ${credits(p.credits)} back to ${p.username}? Say why.`,
                      );
                      if (reason !== null)
                        void run(
                          "fantasy_admin_pilot_refund",
                          { p_user: p.user_id, p_ref: p.ref, p_reason: reason },
                          "Credits given back.",
                        );
                    }}
                  >
                    Give back
                  </Button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No payments yet.</p>
        )}
      </div>
      <div className="space-y-2">
        <h4 className="text-sm font-bold">Face-Off matches</h4>
        {data.matches.length ? (
          <ul className="divide-y divide-border rounded-xl border border-border">
            {data.matches.map((f) => (
              <li
                key={f.id}
                className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm"
              >
                <span>
                  <strong>{f.challenger}</strong> against{" "}
                  <strong>{f.opponent ?? "an invite link"}</strong>
                  {(f.status === "active" || f.status === "finished") &&
                    `, ${f.challenger_goals} to ${f.opponent_goals}`}
                  <span className="block text-xs text-muted-foreground">
                    {MATCH[f.status]}, {when(f.at)}
                  </span>
                </span>
                {["pending", "active", "finished"].includes(f.status) && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => {
                      const reason = askWhy(
                        "Cancel this match and give both entries back? Say why.",
                      );
                      if (reason !== null)
                        void run(
                          "fantasy_admin_faceoff_cancel",
                          { p_id: f.id, p_reason: reason },
                          "Match cancelled and entries given back.",
                        );
                    }}
                  >
                    Cancel match
                  </Button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No matches yet.</p>
        )}
      </div>
    </section>
  );
}

function Prices({
  prices,
  busy,
  onSave,
}: {
  prices: StudioPrices;
  busy: boolean;
  onSave: (p: StudioPrices) => void;
}) {
  const [typed, setTyped] = useState(prices);
  const rows: [keyof StudioPrices, string][] = [
    ["episode", "Full episode, credits"],
    ["faceoff", "Face-Off entry, credits"],
    ["free_entries", "Free Face-Off entries each"],
    ["open_limit", "Challenges open at once"],
  ];
  const changed = rows.some(([k]) => typed[k] !== prices[k]);
  return (
    <form
      className="flex flex-wrap items-end gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (window.confirm("Save these prices? Members always see the price before they pay."))
          onSave(typed);
      }}
    >
      {rows.map(([k, label]) => (
        <label key={k} className="w-40 text-xs font-semibold">
          {label}
          <input
            inputMode="numeric"
            className="mt-1 block h-11 w-full rounded-xl border border-input bg-background px-3 text-sm font-normal tnum"
            value={typed[k]}
            onChange={(e) =>
              setTyped({ ...typed, [k]: Number(e.target.value.replace(/\D/g, "").slice(0, 3)) })
            }
          />
        </label>
      ))}
      <Button type="submit" className="h-11" disabled={busy || !changed}>
        Save prices
      </Button>
    </form>
  );
}
