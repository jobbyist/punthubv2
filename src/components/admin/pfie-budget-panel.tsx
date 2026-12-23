import { useState } from "react";

import { Button } from "@/components/ui/button";
import { useAsync } from "@/hooks/use-async";
import { adminPfieBudget } from "@/lib/admin-pfie-operations.functions";
import { formatDateTime } from "@/lib/format";

const panel = "card-surface p-5";
const usd = (value: number) => "US$" + value.toFixed(2);

/** Admin > PFIE: Parallel spend by family against its monthly ceiling, and the spend guard's backoffs. */
export function PfieBudgetPanel() {
  const [tick, setTick] = useState(0);
  const query = useAsync(() => adminPfieBudget(), [tick]);
  const data = query.data;
  if (query.loading) return <div className="h-32 animate-pulse rounded-xl bg-muted" aria-hidden />;
  if (query.failed || !data)
    return <p className="text-sm text-destructive">Could not load the Parallel budget.</p>;
  const active = data.backoffs.filter((b) => b.active);

  return (
    <section className={panel}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
            PFIE / Parallel budget
          </p>
          <h2 className="mt-1 font-display text-xl font-bold">Monthly ceilings and paused calls</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            This month&apos;s spend per family. An admin alert is raised at{" "}
            {Math.round(data.alertShare * 100)}% of a ceiling or when the spend guard pauses calls,
            and clears itself. Core general traffic stops US$10 below its ceiling so settlement
            keeps headroom.
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={() => setTick((n) => n + 1)}>
          Refresh
        </Button>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {data.budgets.map((b) => {
          const share = b.monthlyUsd > 0 ? b.spentUsd / b.monthlyUsd : 0;
          const warn = share >= data.alertShare;
          return (
            <div key={b.family}>
              <p className="text-xs uppercase text-muted-foreground">{b.family}</p>
              <p
                className={`mt-1 font-display text-2xl font-bold tnum ${warn ? "text-destructive" : ""}`}
              >
                {Math.round(share * 100)}%
              </p>
              <p className="text-xs text-muted-foreground">
                {usd(b.spentUsd)} of {usd(b.monthlyUsd)}
              </p>
              <div className="mt-2 h-1.5 bg-muted" aria-hidden>
                <div
                  className={warn ? "h-full bg-destructive" : "h-full bg-primary"}
                  style={{ width: `${Math.min(100, share * 100)}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <h3 className="mt-6 font-display text-lg font-bold">Guard backoffs · last 7 days</h3>
      <p className="mt-1 text-xs text-muted-foreground">
        {active.length ? `${active.length} active now.` : "None active now."}
      </p>
      {data.backoffs.length > 0 && (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[44rem] text-sm">
            <thead className="text-left text-xs uppercase text-muted-foreground">
              <tr>
                <th className="py-2">State</th>
                <th>Scope</th>
                <th>Family / provider</th>
                <th>Lane</th>
                <th>Reason</th>
                <th>First blocked call</th>
                <th>Ends at</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.backoffs.map((b) => (
                <tr key={b.scope + b.scopeKey}>
                  <td
                    className={`py-2 font-semibold ${b.active ? "text-destructive" : "text-muted-foreground"}`}
                  >
                    {b.active ? "Active" : "Ended"}
                  </td>
                  <td>{b.scope}</td>
                  <td>{b.target}</td>
                  <td>{b.lane ?? "—"}</td>
                  <td>{b.reason}</td>
                  <td>{[b.feature, b.competition].filter(Boolean).join(", ") || "—"}</td>
                  <td className="tnum">{formatDateTime(b.blockedUntil)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
