import { useCallback, useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";

type Summary = {
  days: number;
  human_signups: number;
  attributed: number;
  by_source: {
    source: string;
    medium: string;
    campaign: string;
    signups: number;
    last_touch_differs: number;
  }[];
  by_device: Record<string, number>;
  via_league_invite: number;
  via_referral: number;
  via_tracked_link: number;
};

const db = supabase as unknown as SupabaseClient;

/** Admin > Marketing > Measurement: attributed sign-ups by first-touch source (Campaign Manager 1). */
export function SignupAttributionCard() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<Summary | null>(null);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    const { data: out, error: err } = await db.rpc("admin_signup_attribution_summary", {
      p_days: days,
    });
    setError(Boolean(err));
    setData(err ? null : (out as Summary));
  }, [days]);
  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section className="card-surface rounded-2xl p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-semibold">Sign-ups by source</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Every new human account, by the first campaign link, ad tag, league invite or referral
            that brought it. Recorded on the server at sign-up; "direct" means no tag was present,
            "unknown" means the account pre-dates capture.
          </p>
        </div>
        <select
          aria-label="Period"
          className="h-8 rounded-md border border-input bg-background px-2 text-xs"
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
        >
          {[7, 30, 90, 365].map((d) => (
            <option key={d} value={d}>{`Last ${d} days`}</option>
          ))}
        </select>
      </div>
      {error && <p className="mt-3 text-sm text-muted-foreground">Could not load attribution.</p>}
      {data && (
        <>
          <p className="mt-3 text-sm">
            <strong className="tabular-nums">{data.human_signups}</strong> sign-ups ·{" "}
            <strong className="tabular-nums">{data.attributed}</strong> captured at sign-up · via
            tracked link <span className="tabular-nums">{data.via_tracked_link}</span> · league
            invite <span className="tabular-nums">{data.via_league_invite}</span> · referral or
            ambassador <span className="tabular-nums">{data.via_referral}</span> · devices{" "}
            {Object.entries(data.by_device)
              .map(([k, v]) => `${k} ${v}`)
              .join(", ") || "none"}
          </p>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-muted-foreground">
                <tr>
                  <th className="p-2">Source</th>
                  <th className="p-2">Medium</th>
                  <th className="p-2">Campaign</th>
                  <th className="p-2">Sign-ups</th>
                  <th className="p-2">Last touch differs</th>
                </tr>
              </thead>
              <tbody>
                {data.by_source.map((r) => (
                  <tr
                    key={`${r.source}|${r.medium}|${r.campaign}`}
                    className="border-t border-border"
                  >
                    <td className="p-2">{r.source}</td>
                    <td className="p-2">{r.medium}</td>
                    <td className="p-2 font-mono">{r.campaign}</td>
                    <td className="p-2 tabular-nums">{r.signups}</td>
                    <td className="p-2 tabular-nums">{r.last_touch_differs}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!data.by_source.length && (
            <p className="mt-3 text-sm text-muted-foreground">No sign-ups in this period.</p>
          )}
        </>
      )}
    </section>
  );
}
