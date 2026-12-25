import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useAsync } from "@/hooks/use-async";
import {
  ARENA_LAUNCH_TARGET,
  arenaRpc,
  type ArenaAccessAdmin,
  type ArenaGroup,
} from "@/lib/fantasy-access";

const ERRORS: Record<string, string> = {
  member_not_found: "No member has that username.",
  ai_profile: "That is an AI profile. AI profiles do not take part.",
  member_not_eligible: "That account cannot play: it is banned or has not confirmed 18+.",
};

const GROUPS: Record<ArenaGroup, string> = {
  founding: "Founding Members",
  ambassador: "Brand ambassadors",
  pro: "Puntr Pro members",
};

const message = (e: unknown) =>
  ERRORS[(e as { message?: string })?.message ?? ""] ?? "That did not work. Please try again.";

/** Admin > Fantasy Arena: who can play before launch, and the one switch that opens it to everyone. */
export function FantasyArenaAccessAdmin() {
  const [tick, setTick] = useState(0);
  const [username, setUsername] = useState("");
  const [busy, setBusy] = useState(false);
  const { data, failed } = useAsync(
    () => arenaRpc<ArenaAccessAdmin>("fantasy_admin_access"),
    [tick],
  );

  async function run(fn: string, args: Record<string, unknown>, done: string) {
    setBusy(true);
    try {
      await arenaRpc(fn, args);
      toast.success(done);
      setTick((n) => n + 1);
      return true;
    } catch (e) {
      toast.error(message(e));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function add(event: FormEvent) {
    event.preventDefault();
    const name = username.trim().replace(/^@/, "");
    if (!name) return;
    if (
      await run(
        "fantasy_admin_add_member",
        { p_username: name },
        `@${name} can now play Fantasy Arena.`,
      )
    )
      setUsername("");
  }

  function toggle() {
    if (!data) return;
    const warning = data.open
      ? "Close Fantasy Arena to everyone except admins, the groups switched on and members added by hand?"
      : `Open Fantasy Arena to EVERY member? Your rule is to wait for ${ARENA_LAUNCH_TARGET} weekly active predictors. There are ${data.weekly_predictors} now.`;
    if (window.confirm(warning))
      void run(
        "fantasy_admin_set_open",
        { p_open: !data.open },
        data.open ? "Closed again." : "Fantasy Arena is open to everyone.",
      );
  }

  if (failed)
    return (
      <p role="alert" className="card-surface p-5 text-sm text-destructive">
        Could not load Fantasy Arena access. Confirm your two-factor sign-in and refresh.
      </p>
    );
  if (!data) return <div className="puntr-shimmer h-48 rounded-xl" aria-hidden />;

  return (
    <section className="card-surface space-y-5 p-5" aria-labelledby="arena-access-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 id="arena-access-title" className="text-xl font-bold">
            Who can play
          </h3>
          <p className="mt-1 max-w-xl text-sm text-muted-foreground">
            Admins always can, and so can the groups that are switched on below. Add anyone else by
            username. Everyone must be 18+ and not on a break. The rest see only the landing page.
          </p>
        </div>
        <a
          href="/fantasy-arena"
          className="text-sm font-semibold text-primary underline underline-offset-4"
        >
          Go to Fantasy Arena
        </a>
      </div>

      <dl className="grid gap-3 sm:grid-cols-3">
        {[
          ["Can open the Arena now", String(data.can_play)],
          ["Asked to be told when it opens", String(data.waiting)],
          ["Active predictors, last 7 days", `${data.weekly_predictors} of ${ARENA_LAUNCH_TARGET}`],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl bg-muted/60 p-3">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-1 text-xl font-extrabold tnum">{value}</dd>
          </div>
        ))}
      </dl>

      <ul className="grid gap-3 sm:grid-cols-3">
        {data.groups.map((g) => (
          <li
            key={g.key}
            className="flex items-center justify-between gap-3 rounded-xl border border-border p-3"
          >
            <div>
              <p className="text-sm font-semibold">{GROUPS[g.key]}</p>
              <p className="text-xs text-muted-foreground">
                {g.members} {g.members === 1 ? "member" : "members"}
              </p>
            </div>
            <Switch
              checked={g.on}
              disabled={busy}
              aria-label={`Early access for ${GROUPS[g.key]}`}
              onCheckedChange={(on) =>
                void run(
                  "fantasy_admin_set_group",
                  { p_group: g.key, p_on: on },
                  `${GROUPS[g.key]}: early access ${on ? "on" : "off"}.`,
                )
              }
            />
          </li>
        ))}
      </ul>

      <form onSubmit={(e) => void add(e)} className="flex flex-wrap items-end gap-2">
        <label className="min-w-0 flex-1 text-sm font-medium sm:max-w-xs">
          Username
          <Input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="@username"
            className="mt-1"
            autoComplete="off"
          />
        </label>
        <Button type="submit" disabled={busy || !username.trim()}>
          Give early access
        </Button>
      </form>

      {data.members.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
          Nobody has been added by hand.
        </p>
      ) : (
        <ul className="divide-y divide-border">
          {data.members.map((m) => (
            <li key={m.user_id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">
                  {m.display_name}{" "}
                  <span className="font-normal text-muted-foreground">@{m.username}</span>
                </p>
                <p className="text-xs text-muted-foreground">
                  Added{" "}
                  {new Date(m.added_at).toLocaleDateString("en-ZA", {
                    timeZone: "Africa/Johannesburg",
                  })}
                  {!m.can_play && " · Cannot play right now (on a break or suspended)"}
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() =>
                  void run(
                    "fantasy_admin_remove_member",
                    { p_user: m.user_id },
                    `@${m.username} no longer has early access.`,
                  )
                }
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-4">
        <div>
          <p className="text-sm font-semibold">Open to every member: {data.open ? "ON" : "off"}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Leave this off until launch. Turning it on tells nobody; announcements are separate.
          </p>
        </div>
        <Button
          size="sm"
          variant={data.open ? "destructive" : "outline"}
          disabled={busy}
          onClick={toggle}
        >
          {data.open ? "Close it again" : "Open to everyone"}
        </Button>
      </div>
    </section>
  );
}
