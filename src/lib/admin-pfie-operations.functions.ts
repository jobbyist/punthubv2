import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const LAUNCH_COMPETITIONS = new Set([
  "psl",
  "epl",
  "championship",
  "laliga",
  "ucl",
  "uecl",
  "bundesliga",
  "seriea",
  "ligue1",
  "caf-cc",
]);

function nextCronRun(expression: string, from = new Date()): string | null {
  const fields = expression.trim().split(/\s+/);
  if (fields.length !== 5 || fields.slice(2).some((field) => field !== "*")) return null;
  const parse = (field: string, max: number) => {
    if (field === "*") return Array.from({ length: max + 1 }, (_, i) => i);
    if (field.startsWith("*/")) {
      const step = Number(field.slice(2));
      return Number.isInteger(step) && step > 0
        ? Array.from({ length: Math.ceil((max + 1) / step) }, (_, i) => i * step).filter(
            (n) => n <= max,
          )
        : [];
    }
    return field.split(",").flatMap((part) => {
      if (part.includes("-")) {
        const [start, end] = part.split("-").map(Number);
        return Number.isInteger(start) &&
          Number.isInteger(end) &&
          start >= 0 &&
          end <= max &&
          start <= end
          ? Array.from({ length: end - start + 1 }, (_, i) => start + i)
          : [];
      }
      const value = Number(part);
      return Number.isInteger(value) && value >= 0 && value <= max ? [value] : [];
    });
  };
  const minutes = new Set(parse(fields[0]!, 59));
  const hours = new Set(parse(fields[1]!, 23));
  if (!minutes.size || !hours.size) return null;
  const candidate = new Date(from);
  candidate.setUTCSeconds(0, 0);
  candidate.setUTCMinutes(candidate.getUTCMinutes() + 1);
  for (let i = 0; i < 8 * 24 * 60; i++, candidate.setUTCMinutes(candidate.getUTCMinutes() + 1)) {
    if (minutes.has(candidate.getUTCMinutes()) && hours.has(candidate.getUTCHours())) {
      return candidate.toISOString();
    }
  }
  return null;
}

async function requireAdmin(context: { supabase: SupabaseClient; userId: string }) {
  const { data } = await context.supabase.rpc("is_admin");
  if (data !== true) return null;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as unknown as SupabaseClient;
}

export const adminPfieOperations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await requireAdmin(context as { supabase: SupabaseClient; userId: string });
    if (!db) return null;
    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const [
      runs,
      observations,
      quotas,
      reserves,
      attribution,
      spend,
      schedules,
      snapshots,
      pending,
    ] = await Promise.all([
      db
        .from("pfie_runs")
        .select("id,competition,kind,started_at,ok,error,model,accepted_count,rejected_count")
        .gte("started_at", since)
        .order("started_at", { ascending: false })
        .limit(1500),
      db
        .from("pfie_observations")
        .select("competition,domain,tier,accepted,reject_reason,created_at,source_url", {
          count: "exact",
        })
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(500),
      db.from("api_quota_limits").select("provider,daily_cap,monthly_cap,note").order("provider"),
      db
        .from("api_quota_reserves")
        .select("provider,reserve_provider,feature,reserved_daily,reserved_monthly")
        .order("provider"),
      db
        .from("api_call_events")
        .select("provider,feature,estimated_cost_usd,claimed_at,status")
        .gte("claimed_at", since)
        .order("claimed_at", { ascending: false })
        .limit(10000),
      db.rpc("api_spend_period_status"),
      db.rpc("admin_pfie_scheduler_status"),
      db
        .from("league_standings")
        .select("competition_key,season,team,synced_at")
        .order("synced_at", { ascending: false })
        .limit(1000),
      db.from("standings_applied").select("competition_key").eq("needs_refresh", true).limit(1000),
    ]);
    for (const result of [
      runs,
      observations,
      quotas,
      reserves,
      attribution,
      spend,
      schedules,
      snapshots,
      pending,
    ]) {
      if (result.error)
        throw new Error("PFIE operations data unavailable: " + result.error.message);
    }
    const runRows = runs.data ?? [];
    const grouped = new Map<
      string,
      {
        kind: string;
        competition: string;
        total: number;
        successes: number;
        failures: number;
        consecutiveFailures: number;
        lastAttempt: string | null;
        lastSuccess: string | null;
        lastError: string | null;
        snapshotTeams: number | null;
        snapshotSeason: string | null;
        snapshotAgeHours: number | null;
        pendingRefreshes: number;
      }
    >();
    for (const row of runRows) {
      const key = row.kind + ":" + row.competition;
      let item = grouped.get(key);
      if (!item) {
        item = {
          kind: row.kind,
          competition: row.competition,
          total: 0,
          successes: 0,
          failures: 0,
          consecutiveFailures: 0,
          lastAttempt: row.started_at,
          lastSuccess: null,
          lastError: null,
          snapshotTeams: null,
          snapshotSeason: null,
          snapshotAgeHours: null,
          pendingRefreshes: 0,
        };
        grouped.set(key, item);
      }
      item.total++;
      if (row.ok) {
        item.successes++;
        item.lastSuccess ??= row.started_at;
      } else {
        item.failures++;
        if (item.total === item.failures) item.consecutiveFailures++;
        if (item.lastError === null) item.lastError = row.error;
      }
    }
    const snapshotMap = new Map<string, { season: string; syncedAt: string; teams: Set<string> }>();
    for (const row of snapshots.data ?? []) {
      const key = String(row.competition_key);
      const current = snapshotMap.get(key);
      if (!current || String(row.synced_at) > current.syncedAt) {
        snapshotMap.set(key, {
          season: String(row.season),
          syncedAt: String(row.synced_at),
          teams: new Set([String(row.team)]),
        });
      } else if (String(row.synced_at) === current.syncedAt) {
        current.teams.add(String(row.team));
      }
    }
    const pendingMap = new Map<string, number>();
    for (const row of pending.data ?? []) {
      const key = String(row.competition_key);
      pendingMap.set(key, (pendingMap.get(key) ?? 0) + 1);
    }
    for (const competition of LAUNCH_COMPETITIONS) {
      const key = "standings:" + competition;
      if (!grouped.has(key)) {
        grouped.set(key, {
          kind: "standings",
          competition,
          total: 0,
          successes: 0,
          failures: 0,
          consecutiveFailures: 0,
          lastAttempt: null,
          lastSuccess: null,
          lastError: null,
          snapshotTeams: null,
          snapshotSeason: null,
          snapshotAgeHours: null,
          pendingRefreshes: 0,
        });
      }
    }
    for (const item of grouped.values()) {
      if (item.kind !== "standings") continue;
      const snapshot = snapshotMap.get(item.competition);
      item.pendingRefreshes = pendingMap.get(item.competition) ?? 0;
      if (snapshot) {
        item.lastSuccess = snapshot.syncedAt;
        item.snapshotTeams = snapshot.teams.size;
        item.snapshotSeason = snapshot.season;
        item.snapshotAgeHours = Math.max(
          0,
          Math.round((Date.now() - new Date(snapshot.syncedAt).getTime()) / 3600000),
        );
      }
    }
    const staleStandings = [...grouped.values()].filter(
      (item) =>
        item.kind === "standings" &&
        (item.snapshotAgeHours === null || item.snapshotAgeHours > 36 || item.pendingRefreshes > 0),
    ).length;
    const observationRows = observations.data ?? [];
    const rejected = new Map<string, number>();
    for (const row of observationRows) {
      if (!row.accepted) {
        const key = row.reject_reason || "unspecified";
        rejected.set(key, (rejected.get(key) ?? 0) + 1);
      }
    }
    const usageRows = (attribution.data ?? []).filter((row) =>
      String(row.feature).toLowerCase().includes("pfie"),
    );
    const usageByFeature = new Map<
      string,
      { provider: string; feature: string; calls: number; estimatedUsd: number; lastCall: string }
    >();
    for (const row of usageRows) {
      const feature = String(row.feature);
      const item = usageByFeature.get(feature) ?? {
        provider: String(row.provider),
        feature,
        calls: 0,
        estimatedUsd: 0,
        lastCall: String(row.claimed_at),
      };
      item.calls++;
      item.estimatedUsd += Number(row.estimated_cost_usd ?? 0);
      if (String(row.claimed_at) > item.lastCall) item.lastCall = String(row.claimed_at);
      usageByFeature.set(feature, item);
    }
    const totalCalls = usageRows.length;
    const totalSpend = usageRows.reduce((sum, row) => sum + Number(row.estimated_cost_usd ?? 0), 0);
    const todayUtc = new Date().toISOString().slice(0, 10);
    const dailyByFeature = new Map<string, Map<string, number>>();
    for (const row of usageRows) {
      const feature = String(row.feature);
      const day = String(row.claimed_at).slice(0, 10);
      const daily = dailyByFeature.get(feature) ?? new Map<string, number>();
      daily.set(day, (daily.get(day) ?? 0) + Number(row.estimated_cost_usd ?? 0));
      dailyByFeature.set(feature, daily);
    }
    const featureAlerts = [...dailyByFeature.entries()]
      .flatMap(([feature, daily]) => {
        const todaySpend = daily.get(todayUtc) ?? 0;
        const priorDays = [...daily.entries()]
          .filter(([day]) => day < todayUtc)
          .map(([, amount]) => amount);
        const baselineDaily = priorDays.length
          ? priorDays.reduce((sum, amount) => sum + amount, 0) / 6
          : 0;
        return baselineDaily > 0 && todaySpend > baselineDaily * 2
          ? [{ feature, todaySpend, baselineDaily, multiple: todaySpend / baselineDaily }]
          : [];
      })
      .sort((a, b) => b.multiple - a.multiple);
    const spendRows = Array.isArray(spend.data) ? spend.data : spend.data ? [spend.data] : [];
    const parallelPeriod =
      (spendRows as Record<string, unknown>[]).find((row) => row["family"] === "parallel") ?? null;
    const scheduleRows = (schedules.data ?? []).map((row) => ({
      jobId: Number(row.job_id),
      name: String(row.job_name),
      schedule: String(row.schedule),
      active: row.active === true,
      lastRunAt: row.last_run_at ? String(row.last_run_at) : null,
      lastStatus: row.last_status ? String(row.last_status) : null,
      nextRunAt: nextCronRun(String(row.schedule)),
    }));
    return {
      generatedAt: new Date().toISOString(),
      runs: [...grouped.values()].sort(
        (a, b) => a.kind.localeCompare(b.kind) || a.competition.localeCompare(b.competition),
      ),
      recentRuns: runRows.slice(0, 40).map((row) => ({
        id: row.id,
        competition: row.competition,
        kind: row.kind,
        startedAt: row.started_at,
        ok: row.ok,
        error: row.error,
        model: row.model,
        accepted: row.accepted_count ?? 0,
        rejected: row.rejected_count ?? 0,
      })),
      observationCount: observations.count ?? observationRows.length,
      provenance: observationRows.slice(0, 80).map((row) => ({
        competition: row.competition,
        domain: row.domain,
        tier: row.tier,
        accepted: row.accepted,
        reason: row.reject_reason,
        createdAt: row.created_at,
        sourceUrl: row.source_url,
      })),
      rejectedReasons: [...rejected.entries()]
        .map(([reason, count]) => ({ reason, count }))
        .sort((a, b) => b.count - a.count),
      staleStandings,
      usage: {
        calls: totalCalls,
        estimatedUsd: totalSpend,
        features: [...usageByFeature.values()]
          .sort((a, b) => b.estimatedUsd - a.estimatedUsd)
          .slice(0, 12),
        alerts: featureAlerts,
      },
      quotas: (quotas.data ?? []).map((row) => ({
        provider: row.provider,
        dailyCap: row.daily_cap,
        monthlyCap: row.monthly_cap,
        note: row.note,
      })),
      reserves: (reserves.data ?? []).map((row) => ({
        provider: row.provider,
        reserveProvider: row.reserve_provider,
        feature: row.feature,
        daily: row.reserved_daily,
        monthly: row.reserved_monthly,
      })),
      parallelSpend: parallelPeriod
        ? {
            spentUsd: Number(parallelPeriod["spent_usd"] ?? 0),
            limitUsd: Number(parallelPeriod["limit_usd"] ?? 0),
            remainingUsd: Math.max(
              0,
              Number(parallelPeriod["limit_usd"] ?? 0) - Number(parallelPeriod["spent_usd"] ?? 0),
            ),
            periodEnd: parallelPeriod["period_end"] ? String(parallelPeriod["period_end"]) : null,
          }
        : null,
      schedules: scheduleRows,
    };
  });

export const adminPfieManualRecovery = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { competition: string; job: "standings" | "history" }) => {
    if (!LAUNCH_COMPETITIONS.has(input.competition))
      throw new Error("Competition is outside the PFIE launch allowlist.");
    if (input.job !== "standings" && input.job !== "history")
      throw new Error("Unsupported recovery job.");
    return input;
  })
  .handler(async ({ context, data }) => {
    const ctx = context as { supabase: SupabaseClient; userId: string };
    const db = await requireAdmin(ctx);
    if (!db) throw new Error("Admin access required.");
    const path =
      "/api/cron/sync-tables?job=" +
      data.job +
      "&only=" +
      encodeURIComponent(data.competition) +
      "&max=1&force=1";
    const { error } = await db.rpc("invoke_cron", { p_path: path, p_timeout_ms: 90000 });
    if (error) throw new Error("Could not dispatch PFIE recovery: " + error.message);
    const { error: auditError } = await db.from("admin_actions").insert({
      admin_id: ctx.userId,
      action: "pfie_manual_recovery",
      target: data.job + ":" + data.competition,
      detail: {
        job: data.job,
        competition: data.competition,
        path,
        requested_at: new Date().toISOString(),
      },
    });
    if (auditError)
      throw new Error("Recovery dispatched but audit logging failed: " + auditError.message);
    return { ok: true };
  });

/** Settlement time for the last N days (default 7) and whether the overdue alert email is on. */
export const adminSettlementSla = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((input: { days?: number } | undefined) => ({
    days: Math.min(30, Math.max(1, Math.round(Number(input?.days ?? 7)) || 7)),
  }))
  .handler(async ({ context, data }) => {
    const db = await requireAdmin(context as { supabase: SupabaseClient; userId: string });
    if (!db) return null;
    const [{ data: rows, error }, { data: setting }] = await Promise.all([
      db.rpc("settlement_sla", { p_days: data.days }),
      db
        .from("ops_settings")
        .select("enabled")
        .eq("key", "settlement_overdue_alerts")
        .maybeSingle(),
    ]);
    if (error) throw new Error("Could not load settlement times: " + error.message);
    const { summariseSettlement } = await import("@/lib/pfie/settlement-sla");
    return {
      days: data.days,
      alertsEnabled: Boolean((setting as { enabled?: boolean } | null)?.enabled),
      ...summariseSettlement(
        (rows ?? []) as import("@/lib/pfie/settlement-sla").SlaRow[],
        new Date(),
      ),
    };
  });

/** Switches the overdue-settlement email to the support inbox on or off. Audited. */
export const adminSetSettlementAlerts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { enabled: boolean }) => ({ enabled: input.enabled === true }))
  .handler(async ({ context, data }) => {
    const ctx = context as { supabase: SupabaseClient; userId: string };
    const db = await requireAdmin(ctx);
    if (!db) throw new Error("Admin access required.");
    const { error } = await db
      .from("ops_settings")
      .update({ enabled: data.enabled, updated_at: new Date().toISOString() })
      .eq("key", "settlement_overdue_alerts");
    if (error) throw new Error("Could not change the alert setting: " + error.message);
    await db.from("admin_actions").insert({
      admin_id: ctx.userId,
      action: "settlement_alerts_toggle",
      target: "settlement_overdue_alerts",
      detail: { enabled: data.enabled },
    });
    return { ok: true, enabled: data.enabled };
  });

/** Shared by "Run now" and the overdue-alert "Re-check now": admin-only, budget-guarded, rate-limited, audited. */
async function dispatchPfieRun(
  ctx: { supabase: SupabaseClient; userId: string },
  db: SupabaseClient,
  job: string,
  key: string,
  source: "run_now" | "overdue_recheck",
  extra: Record<string, unknown> = {},
) {
  const { activeCompetitions } = await import("@/lib/sports/competitions");
  const { budgetAllowsRun, cooldownRemainingMs, runNowPath, RUN_NOW_ACTION, RUN_NOW_HOURLY_LIMIT } =
    await import("@/lib/pfie/run-now");
  const path = runNowPath(
    job,
    key,
    activeCompetitions()
      .filter((c) => c.sport === "soccer")
      .map((c) => c.key),
  );
  if (!path) throw new Error("That job or competition cannot be run by hand.");
  const target = job + ":" + key;

  // Budget guard: stop when the Parallel spend period is used up. Provider quotas still apply inside the run.
  const { data: spend } = await db.rpc("api_spend_period_status");
  const rows = (Array.isArray(spend) ? spend : spend ? [spend] : []) as Record<string, unknown>[];
  const parallel = rows.find((r) => r["family"] === "parallel");
  if (
    !budgetAllowsRun(
      parallel
        ? {
            spentUsd: Number(parallel["spent_usd"] ?? 0),
            limitUsd: Number(parallel["limit_usd"] ?? 0),
          }
        : null,
    )
  ) {
    throw new Error("The Parallel budget for this period is used up, so no run was started.");
  }

  // Rate limit: one run of the same job per cool-down, and a cap per admin per hour.
  const hourAgo = new Date(Date.now() - 3_600_000).toISOString();
  const { data: recent, error: recentError } = await db
    .from("admin_actions")
    .select("admin_id, target, created_at")
    .eq("action", RUN_NOW_ACTION)
    .gte("created_at", hourAgo)
    .order("created_at", { ascending: false })
    .limit(200);
  if (recentError) throw new Error("Could not check recent runs: " + recentError.message);
  const mine = (recent ?? []).filter((r) => r.admin_id === ctx.userId);
  if (mine.length >= RUN_NOW_HOURLY_LIMIT)
    throw new Error("Too many manual runs this hour. Try again later.");
  const last = (recent ?? []).find((r) => r.target === target);
  const wait = cooldownRemainingMs(
    job as import("@/lib/pfie/run-now").RunNowJob,
    last?.created_at ?? null,
    Date.now(),
  );
  if (wait > 0)
    throw new Error(
      "This was run a moment ago. Try again in " + Math.ceil(wait / 60_000) + " min.",
    );

  // Audit first: a run that cannot be recorded must not start.
  const { error: auditError } = await db.from("admin_actions").insert({
    admin_id: ctx.userId,
    action: RUN_NOW_ACTION,
    target,
    detail: {
      job,
      competition: key,
      path,
      source,
      requested_at: new Date().toISOString(),
      ...extra,
    },
  });
  if (auditError)
    throw new Error("Could not record the run, so it was not started: " + auditError.message);
  const { error } = await db.rpc("invoke_cron", { p_path: path, p_timeout_ms: 120000 });
  if (error) throw new Error("Could not start the run: " + error.message);
  return { ok: true as const, job, competition: key };
}

/** Starts one PFIE job for one competition now. Results, fixtures, standings or history. */
export const adminPfieRunNow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { job: string; competition: string }) => ({
    job: String(input?.job ?? ""),
    competition: String(input?.competition ?? ""),
  }))
  .handler(async ({ context, data }) => {
    const ctx = context as { supabase: SupabaseClient; userId: string };
    const db = await requireAdmin(ctx);
    if (!db) throw new Error("Admin access required.");
    return dispatchPfieRun(ctx, db, data.job, data.competition, "run_now");
  });

/**
 * "Re-check now" on an overdue-settlement alert: runs the results check for that match's competition with the same
 * pass as the settlement watchdog. It never grades a pick; settlement stays with the normal pipeline.
 */
export const adminRecheckOverdueSettlement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { alertId: string }) => ({ alertId: String(input?.alertId ?? "") }))
  .handler(async ({ context, data }) => {
    const ctx = context as { supabase: SupabaseClient; userId: string };
    const db = await requireAdmin(ctx);
    if (!db) throw new Error("Admin access required.");
    const { OVERDUE_ALERT_KIND } = await import("@/lib/pfie/settlement-alerts.server");
    const { fixtureIdFromOverdueKey } = await import("@/lib/pfie/run-now");
    const { activeCompetitions } = await import("@/lib/sports/competitions");
    const { data: alert } = await db
      .from("admin_notifications")
      .select("kind, dedupe_key, done_at")
      .eq("id", data.alertId)
      .maybeSingle();
    const fixtureId =
      alert && (alert as { kind: string }).kind === OVERDUE_ALERT_KIND
        ? fixtureIdFromOverdueKey(String((alert as { dedupe_key: string }).dedupe_key))
        : null;
    if (!fixtureId) throw new Error("That alert is not an overdue-settlement alert.");
    const { data: fixture } = await db
      .from("fixtures")
      .select("competition, home, away")
      .eq("id", fixtureId)
      .maybeSingle();
    const comp = fixture
      ? activeCompetitions().find(
          (c) => c.name === (fixture as { competition: string }).competition,
        )
      : undefined;
    if (!comp) throw new Error("This match's competition is not read by PFIE.");
    return dispatchPfieRun(ctx, db, "results", comp.key, "overdue_recheck", {
      fixture_id: fixtureId,
    });
  });

/** Parallel families against their monthly ceilings, and guard backoffs from the last seven days (owner, 12 Dec 2026). */
export const adminPfieBudget = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await requireAdmin(context as { supabase: SupabaseClient; userId: string });
    if (!db) return null;
    const { readBudgetState } = await import("@/lib/pfie/budget-alerts.server");
    const { BUDGET_ALERT_SHARE, backoffLane, backoffReason } =
      await import("@/lib/pfie/budget-alerts");
    const { budgets, backoffs } = await readBudgetState(db);
    const now = Date.now();
    return {
      alertShare: BUDGET_ALERT_SHARE,
      budgets,
      backoffs: backoffs
        .sort((a, b) => b.blockedUntil.localeCompare(a.blockedUntil))
        .map((b) => ({
          ...b,
          ...backoffLane(b.scopeKey),
          reason: backoffReason(b.reasonCode),
          active: Date.parse(b.blockedUntil) > now,
        })),
    };
  });
