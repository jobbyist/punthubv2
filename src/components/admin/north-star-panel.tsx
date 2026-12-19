import { useCallback, useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";
import {
  daysToGate,
  gateOutcome,
  NORTH_STAR_GATE,
  NORTH_STAR_GATE_DATE,
  pct,
  PHASE_1_TARGETS,
  STANDING_TARGETS,
} from "@/lib/north-star";

type Week = {
  week_start: string;
  complete: boolean;
  wap: number;
  /** Public picks plus Simple score league guesses (owner decision 4, 19 Dec 2026). Absent on older payloads. */
  wap_incl_score_picks?: number;
  pickers: number;
  picks_per_wap: number | null;
  new: number;
  retained: number;
  resurrected: number;
  resurrected_lapsed_2w_plus: number;
  in_league: number;
  in_private_league: number;
  reachable: number;
};
type Payload = {
  generated_at: string;
  weekly: Week[];
  retention: {
    w1_cohort: number;
    w1_any: number;
    w1_wap: number;
    w4_cohort: number;
    w4_any: number;
    w4_wap: number;
  };
  activation: {
    signups: number;
    matured: number;
    activated: number;
    activated_lite: number;
    picks3: number;
    social: number;
    immature: number;
  };
  baseline: {
    humans: number;
    humans_since_14_dec: number;
    ai_profiles: number;
    admin_profiles: number;
    pickers_7d_all_profiles: number;
    pickers_7d_humans: number;
    picks_7d_all_profiles: number;
    picks_7d_humans: number;
    push_subscribers: number;
    marketing_optins: number;
    private_leagues: number;
    leagues_2plus_members: number;
    signups_started_unfinished: number;
    signups_unfinished_older_than_1d: number;
  };
};

const db = supabase as unknown as SupabaseClient;
const fmt = (n: number | null, suffix = "") => (n === null ? "n/a" : `${n}${suffix}`);

function Row({
  label,
  actual,
  target,
  hit,
}: {
  label: string;
  actual: string;
  target: string;
  hit: boolean | null;
}) {
  return (
    <tr className="border-t border-border">
      <td className="p-2">{label}</td>
      <td className="p-2 tabular-nums font-semibold">{actual}</td>
      <td className="p-2 tabular-nums text-muted-foreground">{target}</td>
      <td className="p-2 text-xs">
        {hit === null ? "No data yet" : hit ? "On target" : "Below target"}
      </td>
    </tr>
  );
}

/** Admin > Marketing > Measurement: weekly North Star panel (Campaign Manager 3). Humans only. */
export function NorthStarPanel() {
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  const load = useCallback(async () => {
    const { data: out, error: err } = await db.rpc("admin_north_star_panel", { p_weeks: 8 });
    setError(Boolean(err));
    setData(err ? null : (out as Payload));
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  async function snapshot() {
    setBusy(true);
    const { data: n, error: err } = await db.rpc("admin_run_measurement_snapshot");
    setBusy(false);
    setNote(err ? "Could not write the snapshot." : `Snapshot saved for ${n} campaigns.`);
  }

  if (error)
    return (
      <section className="card-surface rounded-2xl p-4 sm:p-5">
        <p className="text-sm text-muted-foreground">Could not load the North Star panel.</p>
      </section>
    );
  if (!data)
    return (
      <section className="card-surface rounded-2xl p-4 sm:p-5">
        <p className="text-sm text-muted-foreground">Loading North Star…</p>
      </section>
    );

  const weeks = data.weekly;
  const current = weeks[weeks.length - 1];
  const lastComplete = [...weeks].reverse().find((w) => w.complete);
  const a = data.activation;
  const r = data.retention;
  const b = data.baseline;
  const w1 = pct(r.w1_any, r.w1_cohort);
  const w4 = pct(r.w4_any, r.w4_cohort);
  const activationPct = pct(a.activated, a.matured);
  const litePct = pct(a.activated_lite, a.matured);
  const wapNow = lastComplete?.wap ?? 0;
  const outcome = gateOutcome(wapNow, w4);
  const inLeague = current && current.wap > 0 ? pct(current.in_league, current.wap) : null;
  const inPrivate = current && current.wap > 0 ? pct(current.in_private_league, current.wap) : null;
  const reach = current && current.wap > 0 ? pct(current.reachable, current.wap) : null;
  const maxWap = Math.max(1, ...weeks.map((w) => w.wap), PHASE_1_TARGETS.wap);

  return (
    <section className="card-surface rounded-2xl p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-semibold">North Star: Weekly Active Predictors</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Human accounts with 3+ picks in a Monday to Sunday (SAST) week. AI profiles and admins
            are excluded from every number here. Gate on {NORTH_STAR_GATE_DATE}:{" "}
            {NORTH_STAR_GATE.scale}+ WAP with W4 retention of {NORTH_STAR_GATE.w4}%+ scales;{" "}
            {NORTH_STAR_GATE.rethink} to {NORTH_STAR_GATE.scale - 1} iterates for 60 days; under{" "}
            {NORTH_STAR_GATE.rethink} means rethink the format.
          </p>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => void snapshot()}
          className="h-8 rounded-md border border-input px-3 text-xs font-semibold disabled:opacity-60"
        >
          Save today's snapshot
        </button>
      </div>
      {note && (
        <p className="mt-2 text-xs text-muted-foreground" role="status">
          {note}
        </p>
      )}

      <div className="mt-4 grid gap-3 sm:grid-cols-4">
        <div className="border border-border p-3">
          <p className="text-[11px] uppercase text-muted-foreground">WAP last full week</p>
          <p className="font-display text-3xl font-extrabold tabular-nums">{wapNow}</p>
          <p className="text-xs text-muted-foreground">
            Week of {lastComplete?.week_start ?? "n/a"}
          </p>
        </div>
        <div className="border border-border p-3">
          <p className="text-[11px] uppercase text-muted-foreground">WAP this week so far</p>
          <p className="font-display text-3xl font-extrabold tabular-nums">{current?.wap ?? 0}</p>
          <p className="text-xs text-muted-foreground">Week of {current?.week_start}</p>
        </div>
        <div className="border border-border p-3">
          <p className="text-[11px] uppercase text-muted-foreground">Gate position</p>
          <p className="font-display text-xl font-extrabold">
            {outcome === "scale" ? "Scale" : outcome === "iterate" ? "Iterate" : "Rethink format"}
          </p>
          <p className="text-xs text-muted-foreground">{daysToGate(new Date())} days to the gate</p>
        </div>
        <div className="border border-border p-3">
          <p className="text-[11px] uppercase text-muted-foreground">Human sign-ups</p>
          <p className="font-display text-3xl font-extrabold tabular-nums">{b.humans}</p>
          <p className="text-xs text-muted-foreground">{b.humans_since_14_dec} since 14 Dec</p>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="text-muted-foreground">
            <tr>
              <th className="p-2">Week (Mon)</th>
              <th className="p-2">WAP (target {PHASE_1_TARGETS.wap})</th>
              <th className="p-2">WAP incl. score leagues</th>
              <th className="p-2">New</th>
              <th className="p-2">Retained</th>
              <th className="p-2">Resurrected</th>
              <th className="p-2">Picks per WAP</th>
              <th className="p-2">Any pick</th>
            </tr>
          </thead>
          <tbody>
            {weeks.map((w) => (
              <tr key={w.week_start} className="border-t border-border">
                <td className="p-2">
                  {w.week_start}
                  {!w.complete && " (in progress)"}
                </td>
                <td className="p-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="inline-block h-2 bg-primary"
                      style={{ width: `${Math.round((w.wap / maxWap) * 96)}px` }}
                      aria-hidden="true"
                    />
                    <span className="tabular-nums font-semibold">{w.wap}</span>
                  </div>
                </td>
                <td className="p-2 tabular-nums">{w.wap_incl_score_picks ?? w.wap}</td>
                <td className="p-2 tabular-nums">{w.new}</td>
                <td className="p-2 tabular-nums">{w.retained}</td>
                <td className="p-2 tabular-nums">{w.resurrected}</td>
                <td className="p-2 tabular-nums">{fmt(w.picks_per_wap)}</td>
                <td className="p-2 tabular-nums">{w.pickers}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-1 text-[11px] text-muted-foreground">
        Resurrected = a past WAP who missed the previous week (lapsed 2+ weeks:{" "}
        {current?.resurrected_lapsed_2w_plus ?? 0} this week). New + retained + resurrected = WAP.
      </p>

      <h4 className="mt-5 text-sm font-semibold">Phase 1 targets (14 Dec to 12 Jan)</h4>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="text-muted-foreground">
            <tr>
              <th className="p-2">Measure</th>
              <th className="p-2">Now</th>
              <th className="p-2">Target</th>
              <th className="p-2">Status</th>
            </tr>
          </thead>
          <tbody>
            <Row
              label="Weekly Active Predictors (this week)"
              actual={String(current?.wap ?? 0)}
              target={String(PHASE_1_TARGETS.wap)}
              hit={(current?.wap ?? 0) >= PHASE_1_TARGETS.wap}
            />
            <Row
              label="Cumulative human sign-ups"
              actual={String(b.humans)}
              target={String(PHASE_1_TARGETS.cumulativeSignups)}
              hit={b.humans >= PHASE_1_TARGETS.cumulativeSignups}
            />
            <Row
              label={`Activated, 7 days (${a.activated} of ${a.matured} sign-ups old enough)`}
              actual={fmt(activationPct, "%")}
              target={`${PHASE_1_TARGETS.activationPct}%+`}
              hit={activationPct === null ? null : activationPct >= PHASE_1_TARGETS.activationPct}
            />
            <Row
              label={`Activated-lite: 3 picks + returned (${a.activated_lite})`}
              actual={fmt(litePct, "%")}
              target="tracked until leagues grow"
              hit={null}
            />
            <Row
              label="Private leagues (human-owned, 2+ members)"
              actual={String(b.private_leagues)}
              target={String(PHASE_1_TARGETS.privateLeagues)}
              hit={b.private_leagues >= PHASE_1_TARGETS.privateLeagues}
            />
            <Row
              label="Push subscribers (humans)"
              actual={String(b.push_subscribers)}
              target={String(PHASE_1_TARGETS.pushSubscribers)}
              hit={b.push_subscribers >= PHASE_1_TARGETS.pushSubscribers}
            />
            <Row
              label={`W1 retention, made a pick (cohort ${r.w1_cohort}; 3+ picks: ${fmt(pct(r.w1_wap, r.w1_cohort), "%")})`}
              actual={fmt(w1, "%")}
              target={`${PHASE_1_TARGETS.w1Pct}%+ (standing ${STANDING_TARGETS.w1Pct}%)`}
              hit={w1 === null ? null : w1 >= PHASE_1_TARGETS.w1Pct}
            />
            <Row
              label={`W4 retention, made a pick (cohort ${r.w4_cohort}; 3+ picks: ${fmt(pct(r.w4_wap, r.w4_cohort), "%")})`}
              actual={fmt(w4, "%")}
              target={`${STANDING_TARGETS.w4Pct}%+`}
              hit={w4 === null ? null : w4 >= STANDING_TARGETS.w4Pct}
            />
            <Row
              label="WAP in a league (any league with 2+ members)"
              actual={fmt(inLeague, "%")}
              target={`${STANDING_TARGETS.inLeaguePct}%+`}
              hit={inLeague === null ? null : inLeague >= STANDING_TARGETS.inLeaguePct}
            />
            <Row
              label="WAP in a private (human-owned) league"
              actual={fmt(inPrivate, "%")}
              target={`${STANDING_TARGETS.inLeaguePct}%+`}
              hit={inPrivate === null ? null : inPrivate >= STANDING_TARGETS.inLeaguePct}
            />
            <Row
              label="WAP reachable (push or opted-in email/WhatsApp)"
              actual={fmt(reach, "%")}
              target="tracked"
              hit={null}
            />
          </tbody>
        </table>
      </div>

      <h4 className="mt-5 text-sm font-semibold">Why this differs from earlier figures</h4>
      <p className="mt-1 text-xs text-muted-foreground">
        Last 7 days: {b.pickers_7d_all_profiles} profiles made picks when AI profiles are counted,
        but only {b.pickers_7d_humans} human
        {b.pickers_7d_humans === 1 ? "" : "s"} did ({b.picks_7d_humans} of {b.picks_7d_all_profiles}{" "}
        picks). {b.ai_profiles} AI profiles and {b.admin_profiles} admins are excluded.{" "}
        {b.signups_started_unfinished} accounts started sign-up and never finished (
        {b.signups_unfinished_older_than_1d} of them more than a day ago); only counts are kept.
        Marketing opt-ins: {b.marketing_optins}. Returning members are detected from sign-in and
        session activity and consented analytics events, so the return step is a floor.
      </p>
    </section>
  );
}
