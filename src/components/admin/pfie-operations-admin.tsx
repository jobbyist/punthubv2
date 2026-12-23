import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAsync } from "@/hooks/use-async";
import { adminPfieOperations, adminPfieRunNow } from "@/lib/admin-pfie-operations.functions";
import { formatDateTime } from "@/lib/format";
import { PfieBudgetPanel } from "./pfie-budget-panel";
import { SettlementTimePanel } from "./settlement-time-panel";
import { ManualPolymarketDiscovery } from "./manual-polymarket-discovery";

const panel = "card-surface p-5";
const label = (value: string) => value.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
const money = (value: number) => "$" + value.toFixed(2);

export function PfieOperationsTab() {
  const [tick, setTick] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const query = useAsync(() => adminPfieOperations(), [tick]);
  const data = query.data;
  const runNow = async (competition: string, job: string) => {
    const key = job + ":" + competition;
    setBusy(key);
    try {
      await adminPfieRunNow({ data: { competition, job } });
      toast.success(
        "Run started. Refresh in a minute or two to see its run record; the usual checks and budget limits apply.",
      );
      setTick((n) => n + 1);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not start the run.");
    } finally {
      setBusy(null);
    }
  };
  if (query.loading)
    return (
      <div className="space-y-5">
        <ManualPolymarketDiscovery />
        <div className="h-40 animate-pulse rounded-xl bg-muted" aria-hidden />
      </div>
    );
  if (query.failed)
    return (
      <div className="space-y-5">
        <ManualPolymarketDiscovery />
        <p className="text-sm text-destructive">
          PFIE operations telemetry could not be loaded. Manual Polymarket discovery is independent
          of the scheduler telemetry panel; retry the operations snapshot after checking database
          connectivity.
        </p>
      </div>
    );
  if (data === null)
    return (
      <div className="space-y-5">
        <ManualPolymarketDiscovery />
        <p className="text-sm text-destructive">
          Admin verification failed for PFIE operations. Confirm this account has the admin role and
          complete MFA if a verified factor is enrolled.
        </p>
      </div>
    );
  if (!data)
    return (
      <div className="space-y-5">
        <ManualPolymarketDiscovery />
        <p className="text-sm text-muted-foreground">
          PFIE operations snapshot is unavailable. Manual Polymarket discovery remains available to
          verified admins.
        </p>
      </div>
    );
  const failed = data.runs
    .filter((row) => row.failures > 0)
    .sort((a, b) => b.consecutiveFailures - a.consecutiveFailures);
  const accepted = data.provenance.filter((row) => row.accepted).length;
  const rejected = data.provenance.filter((row) => !row.accepted).length;
  return (
    <div className="space-y-5">
      <ManualPolymarketDiscovery />
      <SettlementTimePanel />
      <PfieBudgetPanel />
      <section className={panel}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
              PFIE / production operations
            </p>
            <h2 className="mt-1 font-display text-xl font-bold">Operational health & recovery</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Seven-day run health, source evidence, scheduler telemetry and bounded provider
              consumption. Secrets and raw member identifiers are never returned.
            </p>
          </div>
          <Button size="sm" variant="outline" onClick={() => setTick((n) => n + 1)}>
            Refresh snapshot
          </Button>
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <p className="text-xs uppercase text-muted-foreground">PFIE provider calls · 7d</p>
            <p className="mt-1 font-display text-2xl font-bold tnum">
              {data.usage.calls.toLocaleString()}
            </p>
            <p className="text-xs text-muted-foreground">
              {money(data.usage.estimatedUsd)} estimated spend
            </p>
          </div>
          <div>
            <p className="text-xs uppercase text-muted-foreground">Parallel runway</p>
            <p className="mt-1 font-display text-2xl font-bold tnum">
              {data.parallelSpend ? money(data.parallelSpend.remainingUsd) : "—"}
            </p>
            <p className="text-xs text-muted-foreground">
              of {money(data.parallelSpend?.limitUsd ?? 0)} remaining
            </p>
          </div>
          <div>
            <p className="text-xs uppercase text-muted-foreground">Observations · 7d</p>
            <p className="mt-1 font-display text-2xl font-bold tnum">
              {data.observationCount.toLocaleString()}
            </p>
            <p className="text-xs text-muted-foreground">
              {accepted} accepted · {rejected} rejected in recent sample
            </p>
          </div>
          <div>
            <p className="text-xs uppercase text-muted-foreground">Failed job groups</p>
            <p className="mt-1 font-display text-2xl font-bold tnum">{failed.length}</p>
            <p className="text-xs text-muted-foreground">Across recorded PFIE job types</p>
          </div>
          <div>
            <p className="text-xs uppercase text-muted-foreground">Standings needing attention</p>
            <p className="mt-1 font-display text-2xl font-bold tnum">{data.staleStandings}</p>
            <p className="text-xs text-muted-foreground">
              Older than 36h or with pending result deltas
            </p>
          </div>
        </div>
      </section>
      <section className={panel}>
        <h3 className="font-display text-lg font-bold">Job health by competition</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Last seven days. Consecutive failures are calculated from the newest run records returned
          for each job/competition pair.
        </p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[58rem] text-sm">
            <thead className="text-left text-xs uppercase text-muted-foreground">
              <tr>
                <th className="py-2">Job</th>
                <th>Competition</th>
                <th>Runs</th>
                <th>Success</th>
                <th>Failures</th>
                <th>Consecutive</th>
                <th>Last attempt</th>
                <th>Last success / snapshot</th>
                <th>Standings snapshot</th>
                <th>Latest failure</th>
                <th>Run now</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.runs.map((row) => (
                <tr key={row.kind + row.competition}>
                  <td className="py-2">{label(row.kind)}</td>
                  <td>{label(row.competition)}</td>
                  <td className="tnum">{row.total}</td>
                  <td className="tnum">{row.successes}</td>
                  <td className={row.failures ? "font-semibold text-destructive tnum" : "tnum"}>
                    {row.failures}
                  </td>
                  <td className="tnum">{row.consecutiveFailures}</td>
                  <td className="text-xs">
                    {row.lastAttempt ? formatDateTime(row.lastAttempt) : "—"}
                  </td>
                  <td className="text-xs">
                    {row.lastSuccess ? formatDateTime(row.lastSuccess) : "—"}
                  </td>
                  <td
                    className={
                      row.kind === "standings" &&
                      (row.pendingRefreshes > 0 ||
                        row.snapshotAgeHours === null ||
                        row.snapshotAgeHours > 36)
                        ? "text-xs font-semibold text-destructive"
                        : "text-xs"
                    }
                  >
                    {row.kind === "standings"
                      ? (row.snapshotTeams ?? 0) +
                        " teams · " +
                        (row.snapshotSeason ?? "no season") +
                        " · " +
                        (row.snapshotAgeHours === null
                          ? "no snapshot"
                          : row.snapshotAgeHours + "h") +
                        " · " +
                        row.pendingRefreshes +
                        " pending"
                      : "—"}
                  </td>
                  <td
                    className="max-w-64 truncate text-xs text-destructive"
                    title={row.lastError ?? ""}
                  >
                    {row.lastError ?? "—"}
                  </td>
                  <td>
                    {["results", "fixtures", "standings", "history"].includes(row.kind) ? (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy !== null}
                        onClick={() => void runNow(row.competition, row.kind)}
                      >
                        {busy === row.kind + ":" + row.competition ? "Starting…" : "Run now"}
                      </Button>
                    ) : (
                      "—"
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className={panel}>
        <h3 className="font-display text-lg font-bold">Scheduler status</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Cron dispatch status confirms the scheduled HTTP request completed; the PFIE job ledger
          above is the source of truth for data-sync success or failure.
        </p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[42rem] text-sm">
            <thead className="text-left text-xs uppercase text-muted-foreground">
              <tr>
                <th className="py-2">Job</th>
                <th>Active</th>
                <th>Schedule (UTC)</th>
                <th>Last run</th>
                <th>Last cron request</th>
                <th>Next run (local)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.schedules.map((row) => (
                <tr key={row.jobId}>
                  <td className="py-2">{row.name}</td>
                  <td>{row.active ? "Active" : "Paused"}</td>
                  <td className="font-mono text-xs">{row.schedule}</td>
                  <td className="text-xs">{row.lastRunAt ? formatDateTime(row.lastRunAt) : "—"}</td>
                  <td>{row.lastStatus ?? "—"}</td>
                  <td className="text-xs">{row.nextRunAt ? formatDateTime(row.nextRunAt) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className={panel}>
        <h3 className="font-display text-lg font-bold">
          Source provenance & rejected observations
        </h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Recent source rows are shown as evidence records, not as proof of independent publisher
          consensus. Rejected records remain visible for diagnosis and are not promoted. Standings
          snapshot age and pending result deltas are sourced from persisted production tables, not
          inferred from scheduler success.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {data.rejectedReasons.slice(0, 8).map((r) => (
            <span key={r.reason} className="rounded-full border border-border px-3 py-1 text-xs">
              {label(r.reason)} · {r.count}
            </span>
          ))}
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[52rem] text-sm">
            <thead className="text-left text-xs uppercase text-muted-foreground">
              <tr>
                <th className="py-2">Competition</th>
                <th>Publisher</th>
                <th>Tier</th>
                <th>Decision</th>
                <th>Reason</th>
                <th>Captured</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.provenance.slice(0, 60).map((row, i) => (
                <tr key={row.competition + row.domain + row.createdAt + i}>
                  <td className="py-2">{label(row.competition)}</td>
                  <td>
                    {row.sourceUrl ? (
                      <a
                        className="text-primary underline"
                        href={row.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {row.domain ?? "Source page"}
                      </a>
                    ) : (
                      (row.domain ?? "—")
                    )}
                  </td>
                  <td>{row.tier ?? "—"}</td>
                  <td>{row.accepted ? "Accepted" : "Rejected"}</td>
                  <td className="text-xs">{row.reason ?? "—"}</td>
                  <td className="text-xs">{formatDateTime(row.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className={panel}>
        <h3 className="font-display text-lg font-bold">Feature spend alerts</h3>
        {data.usage.alerts.length ? (
          <div className="mt-3 space-y-2">
            {data.usage.alerts.map((alert) => (
              <div
                key={alert.feature}
                className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-sm"
              >
                <p className="font-semibold">{alert.feature}</p>
                <p className="text-xs text-muted-foreground">
                  Today's estimated spend {money(alert.todaySpend)} is {alert.multiple.toFixed(1)}×
                  its previous six-day daily average ({money(alert.baselineDaily)}).
                </p>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">
            No PFIE feature has exceeded twice its prior six-day daily spend average.
          </p>
        )}
        <p className="mt-2 text-xs text-muted-foreground">
          These are anomaly alerts, not new hard caps. Existing provider-family and shared budget
          limits remain authoritative.
        </p>
      </section>
      <section className={panel}>
        <h3 className="font-display text-lg font-bold">PFIE spend by feature · last 7 days</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Estimated from individual provider call events. Feature totals are attribution estimates;
          family and shared hard caps remain the enforcement boundary.
        </p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[34rem] text-sm">
            <thead className="text-left text-xs uppercase text-muted-foreground">
              <tr>
                <th className="py-2">Feature</th>
                <th>Provider</th>
                <th>Calls</th>
                <th>Estimated spend</th>
                <th>Last call</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.usage.features.map((row) => (
                <tr key={row.feature}>
                  <td className="py-2">{row.feature}</td>
                  <td>{row.provider}</td>
                  <td className="tnum">{row.calls.toLocaleString()}</td>
                  <td className="tnum">{money(row.estimatedUsd)}</td>
                  <td className="text-xs">{formatDateTime(row.lastCall)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          No separate per-feature hard caps are configured in the current quota model. Use this
          breakdown to identify concentration and adjust feature routing without increasing approved
          family or shared budgets.
        </p>
      </section>
      <section className={panel}>
        <h3 className="font-display text-lg font-bold">Parallel quota ceilings</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Protected settlement capacity is shown separately; the API Usage tab contains full spend
          attribution and family budget details.
        </p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[40rem] text-sm">
            <thead className="text-left text-xs uppercase text-muted-foreground">
              <tr>
                <th className="py-2">Provider pool</th>
                <th>Daily cap</th>
                <th>Monthly cap</th>
                <th>Protected reserve</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.quotas
                .filter((q) => q.provider.startsWith("parallel"))
                .map((q) => {
                  const reserve = data.reserves.find((r) => r.provider === q.provider);
                  return (
                    <tr key={q.provider}>
                      <td className="py-2">{q.provider}</td>
                      <td className="tnum">{q.dailyCap}</td>
                      <td className="tnum">{q.monthlyCap}</td>
                      <td className="tnum">
                        {reserve ? reserve.daily + "/day · " + reserve.monthly + "/month" : "—"}
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </section>
      <p className="text-xs text-muted-foreground">
        Run now starts one job for one competition through the same endpoint as the schedule. It is
        admin-only, recorded in the audit log, rate-limited (a cool-down per job and a cap per hour)
        and stopped when the Parallel budget is used up. Standings and history run for the ten
        launch competitions only. A start is not a successful refresh until a new successful run
        appears above. Picks are never graded by hand: they settle only through the normal pipeline.
      </p>
    </div>
  );
}
