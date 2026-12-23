import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useAsync } from "@/hooks/use-async";
import {
  adminSetSettlementAlerts,
  adminSettlementSla,
} from "@/lib/admin-pfie-operations.functions";
import { formatDateTime } from "@/lib/format";
import { SETTLEMENT_TARGET_MIN } from "@/lib/pfie/settlement-sla";

const panel = "card-surface p-5";
const minutes = (value: number | null) =>
  value === null ? "—" : value < 120 ? `${value} min` : `${(value / 60).toFixed(1)} h`;

/** Admin > PFIE: how long members wait for their picks to be graded (owner target 30 minutes after full time). */
export function SettlementTimePanel() {
  const [tick, setTick] = useState(0);
  const [saving, setSaving] = useState(false);
  const query = useAsync(() => adminSettlementSla({ data: { days: 7 } }), [tick]);
  // Refresh every minute while the panel is open, keeping the last figures on screen while it reloads.
  useEffect(() => {
    const id = setInterval(() => setTick((n) => n + 1), 60_000);
    return () => clearInterval(id);
  }, []);
  const data = query.data;
  if (query.loading && !data)
    return <div className="h-32 animate-pulse rounded-xl bg-muted" aria-hidden />;
  if (query.failed || !data)
    return <p className="text-sm text-destructive">Could not load settlement times.</p>;

  const toggle = async (enabled: boolean) => {
    if (
      enabled &&
      !window.confirm(
        "Email the support inbox once for each match whose picks are still open 30 minutes after full time?",
      )
    )
      return;
    setSaving(true);
    try {
      await adminSetSettlementAlerts({ data: { enabled } });
      toast.success(enabled ? "Overdue alerts switched on." : "Overdue alerts switched off.");
      setTick((n) => n + 1);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not change the alert setting.");
    } finally {
      setSaving(false);
    }
  };
  const graded = data.fixtures.filter((f) => !f.untimed && f.minutesToSettle !== null).slice(0, 25);
  const onTarget = data.withinTargetPct !== null && data.withinTargetPct >= 90;

  return (
    <section className={panel}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
            PFIE / settlement time
          </p>
          <h2 className="mt-1 font-display text-xl font-bold">
            Picks graded within {SETTLEMENT_TARGET_MIN} minutes of full time
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Last {data.days} days, matches with picks. Full time is estimated as kick-off + 110
            minutes. A match still open past the target counts as a miss.
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={() => setTick((n) => n + 1)}>
          Refresh
        </Button>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="text-xs uppercase text-muted-foreground">
            Within {SETTLEMENT_TARGET_MIN} min
          </p>
          <p
            className={`mt-1 font-display text-2xl font-bold tnum ${onTarget ? "text-primary" : "text-destructive"}`}
          >
            {data.withinTargetPct === null ? "—" : `${data.withinTargetPct}%`}
          </p>
          <p className="text-xs text-muted-foreground">
            {data.withinTarget} of {data.timed} matches
          </p>
        </div>
        <div>
          <p className="text-xs uppercase text-muted-foreground">Median</p>
          <p className="mt-1 font-display text-2xl font-bold tnum">{minutes(data.medianMinutes)}</p>
          <p className="text-xs text-muted-foreground">after full time</p>
        </div>
        <div>
          <p className="text-xs uppercase text-muted-foreground">Slowest 10%</p>
          <p className="mt-1 font-display text-2xl font-bold tnum">{minutes(data.p90Minutes)}</p>
          <p className="text-xs text-muted-foreground">
            {data.slowest ? `Slowest: ${data.slowest.home} v ${data.slowest.away}` : "—"}
          </p>
        </div>
        <div>
          <p className="text-xs uppercase text-muted-foreground">Overdue now</p>
          <p
            className={`mt-1 font-display text-2xl font-bold tnum ${data.overdue.length ? "text-destructive" : ""}`}
          >
            {data.overdue.length}
          </p>
          <p className="text-xs text-muted-foreground">
            open picks past {SETTLEMENT_TARGET_MIN} min
          </p>
        </div>
      </div>

      {data.overdue.length > 0 && (
        <div className="mt-5 border border-destructive/40 bg-destructive/5 p-3">
          <p className="text-sm font-semibold text-destructive">Waiting for a result</p>
          <ul className="mt-2 space-y-1 text-sm">
            {data.overdue.map((f) => (
              <li key={f.fixtureId}>
                {f.home} v {f.away} · {f.competition} · {f.open} open · {minutes(f.minutesOpen)}{" "}
                past full time
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border border-border p-3">
        <div>
          <p className="text-sm font-semibold">Email the support inbox when a match is overdue</p>
          <p className="text-xs text-muted-foreground">
            One email per match, match details only. Checked every five minutes.
          </p>
        </div>
        <Switch
          checked={data.alertsEnabled}
          disabled={saving}
          onCheckedChange={(v) => void toggle(v)}
          aria-label="Overdue settlement emails"
        />
      </div>

      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[44rem] text-sm">
          <thead className="text-left text-xs uppercase text-muted-foreground">
            <tr>
              <th className="py-2">Match</th>
              <th>Competition</th>
              <th>Kick-off</th>
              <th>Score</th>
              <th>Picks</th>
              <th>Graded after full time</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {graded.map((f) => (
              <tr key={f.fixtureId}>
                <td className="py-2">
                  {f.home} v {f.away}
                </td>
                <td>{f.competition}</td>
                <td className="text-xs">{formatDateTime(f.kickoffAt)}</td>
                <td className="tnum">{f.score ?? "—"}</td>
                <td className="tnum">
                  {f.picks - f.open}/{f.picks}
                </td>
                <td
                  className={`tnum ${(f.minutesToSettle ?? 0) > SETTLEMENT_TARGET_MIN ? "font-semibold text-destructive" : "text-primary"}`}
                >
                  {minutes(f.minutesToSettle)}
                </td>
              </tr>
            ))}
            {!graded.length && (
              <tr>
                <td colSpan={6} className="py-3 text-sm text-muted-foreground">
                  No graded matches in this window.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
