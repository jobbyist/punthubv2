import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAsync } from "@/hooks/use-async";
import { supabase } from "@/integrations/supabase/client";

/** Monday (SAST) of the most recent finished week, as YYYY-MM-DD. */
export function lastFinishedWeek(now = new Date()): string {
  const sast = new Date(now.getTime() + 2 * 3_600_000);
  const day = (sast.getUTCDay() + 6) % 7; // Monday = 0
  const monday = new Date(Date.UTC(sast.getUTCFullYear(), sast.getUTCMonth(), sast.getUTCDate() - day - 7));
  return monday.toISOString().slice(0, 10);
}

const panel = "rounded-xl border border-border bg-card p-4";
const message = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");

/** Admin > Users > Community badges: switch badges on or off, preview and run a week, grant or revoke by hand. */
export function CommunityBadgesAdmin() {
  const [tick, setTick] = useState(0);
  const overview = useAsync(async () => {
    const { data, error } = await supabase.rpc("admin_badge_overview");
    if (error) throw error;
    return data ?? [];
  }, [tick]);

  const [week, setWeek] = useState(lastFinishedWeek());
  const preview = useAsync(async () => {
    const { data, error } = await supabase.rpc("admin_badge_preview", { p_week: week });
    if (error) throw error;
    return data ?? [];
  }, [week, tick]);

  const [username, setUsername] = useState("");
  const [lookup, setLookup] = useState("");
  const [reason, setReason] = useState("");
  const [grantKey, setGrantKey] = useState("community_star");
  const [busy, setBusy] = useState(false);
  const held = useAsync(async () => {
    if (!lookup) return [];
    const { data, error } = await supabase.rpc("admin_member_badges", { p_username: lookup });
    if (error) throw error;
    return data ?? [];
  }, [lookup, tick]);

  async function act(run: () => PromiseLike<{ error: { message: string } | null }>, done: string) {
    setBusy(true);
    try {
      const { error } = await run();
      if (error) throw new Error(error.message);
      toast.success(done);
      setTick((n) => n + 1);
    } catch (e) {
      toast.error(message(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <section className={panel}>
        <h3 className="font-semibold">Community badges</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Awarded every Tuesday for the week before: the top 3 in public leagues (league points) and the top 3 by pick
          accuracy (10 or more settled picks), human and AI profiles ranked separately. Private Mini-League results
          never earn a badge. Switching a badge off hides it everywhere; awards already made are kept.
        </p>
        {overview.loading && <p className="mt-3 text-sm text-muted-foreground">Loading…</p>}
        {overview.failed && <p className="mt-3 text-sm text-destructive">Could not load the badges.</p>}
        <ul className="mt-3 divide-y divide-border">
          {(overview.data ?? []).map((b) => (
            <li key={b.key} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <div className="min-w-0">
                <p className="text-sm font-medium">
                  {b.name} <span className="text-xs font-normal text-muted-foreground">({b.tier}, {b.kind})</span>
                </p>
                <p className="text-xs text-muted-foreground">
                  {b.description} {b.awarded} awarded.
                </p>
              </div>
              <Button
                size="sm"
                variant={b.active ? "outline" : "default"}
                className="rounded-lg"
                disabled={busy}
                onClick={() =>
                  void act(
                    () => supabase.rpc("admin_set_badge_active", { p_key: b.key, p_active: !b.active }),
                    b.active ? "Badge switched off." : "Badge switched on.",
                  )
                }
              >
                {b.active ? "Switch off" : "Switch on"}
              </Button>
            </li>
          ))}
        </ul>
      </section>

      <section className={panel}>
        <h3 className="font-semibold">Award a week</h3>
        <div className="mt-2 flex flex-wrap items-end gap-2">
          <label className="text-sm">
            <span className="mb-1 block text-xs text-muted-foreground">Week starting (Monday)</span>
            <Input type="date" value={week} onChange={(e) => setWeek(e.target.value)} className="w-44" />
          </label>
          <Button
            disabled={busy || !week}
            className="rounded-lg"
            onClick={() =>
              void act(() => supabase.rpc("admin_run_badge_awards", { p_week: week }), "Awards run for that week.")
            }
          >
            Run awards
          </Button>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Preview of who would earn a badge. Running is safe to repeat: nobody is awarded the same badge twice for a week.
        </p>
        {(preview.data ?? []).length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">No one qualifies for that week yet.</p>
        ) : (
          <ul className="mt-2 divide-y divide-border text-sm">
            {(preview.data ?? []).map((p) => (
              <li key={`${p.badge_key}-${p.username}`} className="flex flex-wrap justify-between gap-2 py-1.5">
                <span>
                  {p.username} {p.is_ai && <span className="text-xs text-muted-foreground">(AI)</span>}
                </span>
                <span className="text-muted-foreground">
                  {p.badge_key} · #{p.rank} {p.already ? "· already awarded" : ""}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={panel}>
        <h3 className="font-semibold">Grant or revoke for one member</h3>
        <form
          className="mt-2 flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            setLookup(username.trim());
          }}
        >
          <Input
            aria-label="Username"
            placeholder="Username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="min-w-[12rem] flex-1"
          />
          <Button type="submit" variant="outline" className="rounded-lg">
            Look up
          </Button>
        </form>
        {lookup && (
          <div className="mt-3 space-y-3">
            <ul className="divide-y divide-border text-sm">
              {(held.data ?? []).map((m) => (
                <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
                  <span className={m.revoked_at ? "text-muted-foreground line-through" : ""}>
                    {m.badge_key} · {m.period_key} · {m.source}
                  </span>
                  {m.revoked_at ? (
                    <span className="text-xs text-muted-foreground">revoked: {m.revoke_reason}</span>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-lg"
                      disabled={busy || !reason.trim()}
                      onClick={() =>
                        void act(
                          () => supabase.rpc("admin_revoke_member_badge", { p_id: m.id, p_reason: reason }),
                          "Badge revoked.",
                        )
                      }
                    >
                      Revoke
                    </Button>
                  )}
                </li>
              ))}
              {!held.loading && (held.data ?? []).length === 0 && (
                <li className="py-1.5 text-muted-foreground">No badges yet.</li>
              )}
            </ul>
            <div className="flex flex-wrap gap-2">
              <select
                aria-label="Badge to grant"
                value={grantKey}
                onChange={(e) => setGrantKey(e.target.value)}
                className="h-10 rounded-lg border border-input bg-background px-3 text-base sm:text-sm"
              >
                {(overview.data ?? []).map((b) => (
                  <option key={b.key} value={b.key}>
                    {b.name}
                  </option>
                ))}
              </select>
              <Input
                aria-label="Reason (required, kept in the audit log)"
                placeholder="Reason (required, kept in the audit log)"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="min-w-[14rem] flex-1"
              />
              <Button
                disabled={busy || !reason.trim()}
                className="rounded-lg"
                onClick={() =>
                  void act(
                    () => supabase.rpc("admin_grant_member_badge", { p_username: lookup, p_key: grantKey, p_reason: reason }),
                    "Badge granted.",
                  )
                }
              >
                Grant
              </Button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
