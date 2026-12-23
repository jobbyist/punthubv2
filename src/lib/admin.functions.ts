import type { SupabaseClient } from "@supabase/supabase-js";
import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { csvProviderRef, parseFixtureCsv } from "@/lib/sports/csv";

export type ImportResult =
  | { ok: true; imported: number }
  | {
      ok: false;
      code: "forbidden" | "invalid" | "error";
      errors?: { line: number; message: string }[];
    };

/**
 * Admin-only fallback for fixtures the provider misses. The role is checked on the server through is_admin().
 * The whole file is rejected if any row is bad, so a partial import never happens by accident.
 */
export const importFixturesCsv = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => {
    const csv =
      typeof input === "object" && input !== null ? (input as { csv?: unknown }).csv : undefined;
    if (typeof csv !== "string" || csv.length === 0 || csv.length > 200_000)
      throw new Error("invalid csv");
    return { csv };
  })
  .handler(async ({ data, context }): Promise<ImportResult> => {
    const { data: isAdmin } = await context.supabase.rpc("is_admin");
    if (isAdmin !== true) return { ok: false, code: "forbidden" };

    const parsed = parseFixtureCsv(data.csv);
    if (parsed.errors.length > 0 || parsed.rows.length === 0) {
      return { ok: false, code: "invalid", errors: parsed.errors };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("fixtures").upsert(
      parsed.rows.map((r) => ({
        provider: "csv",
        provider_ref: csvProviderRef(r),
        sport: r.sport,
        competition: r.competition,
        home: r.home,
        away: r.away,
        kickoff_at: r.kickoffAt,
      })),
      { onConflict: "provider,provider_ref", ignoreDuplicates: false },
    );
    if (error) {
      console.error("fixture csv import failed", error);
      return { ok: false, code: "error" };
    }
    return { ok: true, imported: parsed.rows.length };
  });

// ---------------------------------------------------------------------------------------------------------
// Admin actions the database cannot enforce by itself. The role is re-checked on the server every time with
// is_admin(), which reads the signed-in user's own profile, so a changed browser state grants nothing.
// ---------------------------------------------------------------------------------------------------------

type Ctx = { supabase: { rpc: (fn: "is_admin") => PromiseLike<{ data: boolean | null }> } };

async function isAdmin(context: Ctx): Promise<boolean> {
  const { data } = await context.supabase.rpc("is_admin");
  return data === true;
}

const uuid = (v: unknown) => {
  if (typeof v !== "string" || !/^[0-9a-f-]{36}$/i.test(v)) throw new Error("invalid id");
  return v;
};

export type AdminResult = { ok: true } | { ok: false; code: "forbidden" | "invalid" | "error" };

/** Ban or unban a member. You cannot change your own ban or an admin's. */
export const adminSetBanned = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => {
    const o = (typeof input === "object" && input !== null ? input : {}) as {
      userId?: unknown;
      banned?: unknown;
    };
    if (typeof o.banned !== "boolean") throw new Error("invalid");
    return { userId: uuid(o.userId), banned: o.banned };
  })
  .handler(async ({ data, context }): Promise<AdminResult> => {
    if (!(await isAdmin(context))) return { ok: false, code: "forbidden" };
    if (data.userId === context.userId) return { ok: false, code: "invalid" };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: target, error: targetError } = await supabaseAdmin
      .from("profiles")
      .select("role")
      .eq("id", data.userId)
      .maybeSingle();
    if (targetError) return { ok: false, code: "error" };
    if (target?.role === "admin") return { ok: false, code: "invalid" };

    // Auth users can exist before onboarding creates their public profile. Keep those accounts manageable
    // without fabricating a profile that would bypass the age, consent and onboarding workflow.
    if (!target) {
      const { data: authTarget, error: authLookupError } =
        await supabaseAdmin.auth.admin.getUserById(data.userId);
      if (authLookupError || !authTarget.user) return { ok: false, code: "invalid" };
      const { error } = await supabaseAdmin.auth.admin.updateUserById(data.userId, {
        ban_duration: data.banned ? "876000h" : "none",
      });
      if (error) {
        console.error("pending signup ban update failed", error);
        return { ok: false, code: "error" };
      }
      return { ok: true };
    }

    const { error } = await supabaseAdmin
      .from("profiles")
      .update({ is_banned: data.banned })
      .eq("id", data.userId);
    if (error) {
      console.error("ban update failed", error);
      return { ok: false, code: "error" };
    }
    return { ok: true };
  });

export interface SettlementOverview {
  totalPending: number;
  fixtures: {
    fixtureId: string;
    label: string;
    status: string;
    score: string | null;
    pending: number;
    /** False when the fixture is final but has no score yet: it cannot be graded automatically. */
    settleable: boolean;
  }[];
  /** Picks attached to matches past kick-off whose fixture has not received a final status yet. */
  resultPending: {
    fixtureId: string;
    label: string;
    status: string;
    kickoffAt: string;
    pending: number;
    /** The free live feed's score for this match, not yet verified (display only, never graded from here). */
    feedScore: string | null;
    /** "post" once the feed shows full time. */
    feedState: string | null;
  }[];
  /** When this was read, so the tab can show how fresh it is. */
  readAt: string;
}

/** Final fixtures that still have picks waiting for a first settlement. */
export const adminSettlementOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<SettlementOverview | null> => {
    if (!(await isAdmin(context))) return null;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: pending, error } = await supabaseAdmin.rpc("pending_settlements");
    if (error) throw error;
    const { data: awaiting, error: awaitingError } =
      await supabaseAdmin.rpc("pending_result_fixtures");
    // A Vercel preview may point at a database before this additive migration has been applied.
    if (awaitingError && awaitingError.code !== "PGRST202") throw awaitingError;
    const readAt = new Date().toISOString();
    const awaitingIds = (awaiting ?? []).map((f) => f.fixture_id);
    const feed = new Map<
      string,
      { home_score: number | null; away_score: number | null; state: string | null }
    >();
    if (awaitingIds.length) {
      const { data: live } = await supabaseAdmin
        .from("live_scores")
        .select("fixture_id, home_score, away_score, state")
        .in("fixture_id", awaitingIds);
      for (const row of live ?? []) feed.set(row.fixture_id, row);
    }
    const resultPending = (awaiting ?? []).map((f) => {
      const live = feed.get(f.fixture_id);
      return {
        fixtureId: f.fixture_id,
        label: `${f.home} v ${f.away}`,
        status: f.status,
        kickoffAt: f.kickoff_at,
        pending: Number(f.pending),
        feedScore:
          live && live.home_score !== null && live.away_score !== null
            ? `${live.home_score} - ${live.away_score}`
            : null,
        feedState: live?.state ?? null,
      };
    });
    const ids = (pending ?? []).map((p) => p.prediction_id);
    if (ids.length === 0) return { totalPending: 0, fixtures: [], resultPending, readAt };
    const { data: preds, error: predsError } = await supabaseAdmin
      .from("predictions")
      .select("id, fixture_id")
      .in("id", ids.slice(0, 500));
    if (predsError) throw predsError;
    const fixtureIds = [...new Set((preds ?? []).map((p) => p.fixture_id))];
    const { data: fixtures, error: fixturesError } = await supabaseAdmin
      .from("fixtures")
      .select("id, home, away, status, home_score, away_score")
      .in("id", fixtureIds);
    if (fixturesError) throw fixturesError;
    const byFixture = new Map<string, number>();
    for (const p of preds ?? [])
      byFixture.set(p.fixture_id, (byFixture.get(p.fixture_id) ?? 0) + 1);
    return {
      totalPending: ids.length,
      fixtures: (fixtures ?? []).map((f) => ({
        fixtureId: f.id,
        label: `${f.home} v ${f.away}`,
        status: f.status,
        score:
          f.home_score !== null && f.away_score !== null
            ? `${f.home_score} - ${f.away_score}`
            : null,
        pending: byFixture.get(f.id) ?? 0,
        settleable: f.status === "finished" && f.home_score !== null && f.away_score !== null,
      })),
      resultPending,
      readAt,
    };
  });

/** Runs the same settlement the cron runs, on demand. */
export const adminSettleAll = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(
    async ({
      context,
    }): Promise<
      | { ok: true; graded: number; inserted: number; skipped: number }
      | { ok: false; code: "forbidden" | "error" }
    > => {
      if (!(await isAdmin(context))) return { ok: false, code: "forbidden" };
      try {
        const { runSettlement } = await import("@/lib/settle.server");
        const { createSettlementStore } = await import("@/lib/settlement-store.server");
        const r = await runSettlement(createSettlementStore());
        return { ok: true, graded: r.graded, inserted: r.inserted, skipped: r.skipped };
      } catch (error) {
        console.error("admin settle failed", error);
        return { ok: false, code: "error" };
      }
    },
  );

/** Runs the fixture and result syncs on demand. Uses provider calls from the daily quota. */
export const adminResync = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(
    async ({
      context,
    }): Promise<
      | {
          ok: true;
          fixtures: { calls: number; upserted: number };
          results: { calls: number; upserted: number };
          skipped: string[];
        }
      | { ok: false; code: "forbidden" | "not_configured" | "error" }
    > => {
      if (!(await isAdmin(context))) return { ok: false, code: "forbidden" };
      try {
        const { createSportsProvider } = await import("@/lib/sports/select.server");
        const provider = await createSportsProvider();
        if (!provider) return { ok: false, code: "not_configured" };
        const { syncFixtures, syncResults } = await import("@/lib/sports/sync.server");
        const { createFixtureStore } = await import("@/lib/sports/store.server");
        const store = createFixtureStore();
        const f = await syncFixtures(provider, store);
        const r = await syncResults(provider, store);
        return {
          ok: true,
          fixtures: { calls: f.calls, upserted: f.upserted },
          results: { calls: r.calls, upserted: r.upserted },
          skipped: [...f.skipped, ...r.skipped].map((s) => `${s.key}: ${s.reason}`),
        };
      } catch (error) {
        console.error("admin resync failed", error);
        return { ok: false, code: "error" };
      }
    },
  );

export interface AdminUserRow {
  id: string;
  username: string | null;
  email: string | null;
  role: string;
  isBanned: boolean;
  accountStatus: "member" | "onboarding" | "underage";
  emailConfirmedAt: string | null;
  foundingNumber: number | null;
  createdAt: string;
}

/**
 * Lists Auth accounts, not just public profiles. A successful email/OAuth signup exists in auth.users
 * before the member completes the age, consent and profile onboarding flow.
 */
export const adminFindUsers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => {
    const q = (input as { query?: unknown } | null)?.query;
    return {
      query:
        typeof q === "string"
          ? q
              .trim()
              .slice(0, 80)
              .replace(/[%_,()]/g, "")
              .toLowerCase()
          : "",
    };
  })
  .handler(async ({ data, context }): Promise<AdminUserRow[] | null> => {
    if (!(await isAdmin(context))) return null;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Supabase Auth's admin list is paginated. Read every page so accounts never disappear
    // merely because the project grows beyond the first 1,000 users.
    const perPage = 1000;
    const authUsers: Awaited<
      ReturnType<typeof supabaseAdmin.auth.admin.listUsers>
    >["data"]["users"] = [];
    for (let page = 1; ; page += 1) {
      const { data: authResult, error: authError } = await supabaseAdmin.auth.admin.listUsers({
        page,
        perPage,
      });
      if (authError) throw authError;
      const batch = authResult.users ?? [];
      authUsers.push(...batch);
      if (batch.length < perPage) break;
    }
    if (authUsers.length === 0) return [];

    // Keep each PostgREST IN filter comfortably below URL/request-size limits.
    const profiles: Array<{
      id: string;
      username: string | null;
      role: string;
      is_banned: boolean;
      founding_number: number | null;
    }> = [];
    for (let offset = 0; offset < authUsers.length; offset += 500) {
      const ids = authUsers.slice(offset, offset + 500).map((user) => user.id);
      const { data: batch, error: profileError } = await supabaseAdmin
        .from("profiles")
        .select("id, username, role, is_banned, founding_number")
        .in("id", ids);
      if (profileError) throw profileError;
      profiles.push(...(batch ?? []));
    }

    // Empty until the underage_signups migration is applied.
    const { data: flagged } = await (supabaseAdmin as unknown as SupabaseClient)
      .from("underage_signups")
      .select("user_id")
      .limit(5000);
    const underage = new Set((flagged ?? []).map((row) => row.user_id as string));
    const profileById = new Map(profiles.map((profile) => [profile.id, profile] as const));
    const rows = authUsers.map((authUser): AdminUserRow => {
      const profile = profileById.get(authUser.id);
      const bannedUntil = (authUser as typeof authUser & { banned_until?: string | null })
        .banned_until;
      const authBanned = !!bannedUntil && new Date(bannedUntil).getTime() > Date.now();
      return {
        id: authUser.id,
        username: profile?.username ?? null,
        email: authUser.email ?? null,
        role: profile?.role ?? "user",
        isBanned: profile?.is_banned ?? authBanned,
        accountStatus: profile ? "member" : underage.has(authUser.id) ? "underage" : "onboarding",
        emailConfirmedAt: authUser.email_confirmed_at ?? null,
        foundingNumber: profile?.founding_number ?? null,
        createdAt: authUser.created_at,
      };
    });

    const filtered = data.query
      ? rows.filter((row) =>
          [row.username ?? "", row.email ?? "", row.id].some((value) =>
            value.toLowerCase().includes(data.query),
          ),
        )
      : rows;
    return filtered.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  });

export interface LaunchStatus {
  /** True when LAUNCH_EMAILS_ENABLED=true on the server. Nothing is sent while it is off. */
  enabled: boolean;
  /** True when the email service is configured on the server. */
  emailConfigured: boolean;
  /** The official launch date (LAUNCH_DATE). */
  launchDate: string;
  /** The day Founding sign-ups open (FOUNDING_OPEN_DATE). The email waves count from it. */
  signupOpenDate: string;
  waves: { wave: number; date: string; sent: number; failed: number }[];
}

/** Where the launch email waves stand. Reads server settings, so it runs on the server. */
export const adminLaunchStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<LaunchStatus | null> => {
    if (!(await isAdmin(context))) return null;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { launchDate, signupOpenDate, waveDates } = await import("@/lib/launch");
    const launch = launchDate(process.env["LAUNCH_DATE"]);
    const signupOpen = signupOpenDate(process.env["FOUNDING_OPEN_DATE"]);
    const { data } = await supabaseAdmin.from("launch_email_sends").select("wave, status");
    return {
      enabled: process.env["LAUNCH_EMAILS_ENABLED"] === "true",
      emailConfigured: Boolean(process.env["RESEND_API_KEY"]),
      launchDate: launch,
      signupOpenDate: signupOpen,
      waves: waveDates(signupOpen).map(({ wave, date }) => ({
        wave,
        date,
        sent: (data ?? []).filter((r) => r.wave === wave && r.status === "sent").length,
        failed: (data ?? []).filter((r) => r.wave === wave && r.status === "failed").length,
      })),
    };
  });
