import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  requireResponsiblePlayIdentity,
  requireSupabaseAuth,
} from "@/integrations/supabase/auth-middleware";
import {
  runCompleteSignup,
  signupSchema,
  type AttributionInput,
  usernameSchema,
  type SignupResult,
} from "@/lib/accounts.logic";
import { runUsernameSignIn, type UsernameSignInResult } from "@/lib/username-signin.logic";

export type { SignupResult } from "@/lib/accounts.logic";
export type UsernameUpdateResult =
  | { ok: true; username: string }
  | { ok: false; code: "invalid_username" | "username_taken" | "not_editable" | "error" };

/** Changes only the signed-in member's public username; the database enforces uniqueness and excludes AI accounts. */
export const updateMyUsername = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => {
    const o = (typeof input === "object" && input !== null ? input : {}) as { username?: unknown };
    return {
      username: usernameSchema.safeParse(o.username).success
        ? usernameSchema.parse(o.username)
        : "",
    };
  })
  .handler(async ({ data, context }): Promise<UsernameUpdateResult> => {
    if (!data.username) return { ok: false, code: "invalid_username" };
    const { data: username, error } = await context.supabase.rpc("update_my_username", {
      p_username: data.username,
    });
    if (error) {
      const message = error.message.toLowerCase();
      if (message.includes("username_taken") || message.includes("unique")) {
        return { ok: false, code: "username_taken" };
      }
      if (message.includes("invalid_username")) return { ok: false, code: "invalid_username" };
      if (message.includes("not_editable")) return { ok: false, code: "not_editable" };
      console.error("update_my_username failed", error.message);
      return { ok: false, code: "error" };
    }
    return { ok: true, username: String(username ?? data.username) };
  });

/** Records an under-18 sign-up (account id and time only). If that cannot be stored, the bare sign-in is removed. */
async function flagUnderage(userId: string): Promise<boolean> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as unknown as SupabaseClient;
  const { data: existing } = await db.from("profiles").select("id").eq("id", userId).maybeSingle();
  if (existing) return false;
  const { error } = await db
    .from("underage_signups")
    .upsert({ user_id: userId }, { onConflict: "user_id", ignoreDuplicates: true });
  if (!error) return true;
  console.error("underage flag failed", error.message);
  return !(await supabaseAdmin.auth.admin.deleteUser(userId)).error;
}

/** Writes the sign-up's first/last touch with the service role. Always writes a row ("direct" when there are no tags). */
async function recordSignupAttributionServer(
  userId: string,
  attribution: AttributionInput | undefined,
  ref: string | null,
) {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const payload = attribution
      ? {
          first: attribution.first,
          last: attribution.last,
          ref: attribution.ref ?? ref ?? undefined,
          league: attribution.league,
        }
      : { ref: ref ?? undefined };
    const { error } = await (supabaseAdmin as unknown as SupabaseClient).rpc(
      "record_signup_attribution_server",
      { p_user: userId, p_payload: payload, p_device: attribution?.device ?? "unknown" },
    );
    if (error) console.error("signup attribution not saved", error.message);
  } catch (error) {
    console.error("signup attribution failed", error instanceof Error ? error.message : error);
  }
}

/**
 * Creates the signed-in user's profile and consent rows in one transaction (complete_signup).
 * Age is checked first, on the server. An under-18 attempt creates no profile and keeps no date of birth.
 */
export const completeSignup = createServerFn({ method: "POST" })
  // Profileless users must be allowed to create their first profile. The standard access middleware
  // checks is_puntr_access_allowed(), which intentionally returns false until that profile exists.
  // Identity-only auth is safe here: complete_signup uses auth.uid(), validates age, and writes only
  // the caller's own profile and consent records transactionally.
  .middleware([requireResponsiblePlayIdentity])
  .validator((input: unknown) => signupSchema.parse(input))
  .handler(async ({ data, context }): Promise<SignupResult> => {
    const { supabase, userId } = context;
    const result = await runCompleteSignup(data, {
      now: new Date(),
      rpc: (fn, args) => supabase.rpc(fn, args),
      flagUnderage: async () => {
        if (!(await flagUnderage(userId))) console.error("under-18 account not flagged or removed");
      },
      saveDetails: async (details) => {
        const { error } = await (supabase as unknown as SupabaseClient)
          .from("member_details")
          .upsert({ user_id: userId, ...details }, { onConflict: "user_id" });
        if (error) console.error("signup private details not saved", error.message);
      },
    });
    // Attribution is written here, on the server, for every new account (tags only, no personal information).
    // It runs after the profile exists and can never fail or delay the sign-up.
    if (result.ok) await recordSignupAttributionServer(userId, data.attribution, data.ref);
    return result;
  });

/** Called when the browser has already blocked an under-18 date of birth. The date itself is not sent. */
export const flagUnderageSignup = createServerFn({ method: "POST" })
  // The account has no profile yet, so use identity validation rather than the profile-based access gate.
  .middleware([requireResponsiblePlayIdentity])
  .handler(async ({ context }): Promise<{ ok: boolean }> => ({
    ok: await flagUnderage(context.userId),
  }));

/** Whether this signed-in account was already blocked as under 18. */
export const isUnderageSignup = createServerFn({ method: "GET" })
  .middleware([requireResponsiblePlayIdentity])
  .handler(async ({ context }): Promise<boolean> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await (supabaseAdmin as unknown as SupabaseClient)
      .from("underage_signups")
      .select("user_id")
      .eq("user_id", context.userId)
      .maybeSingle();
    return Boolean(data);
  });

/**
 * Account deletion. anonymise_account removes email-linked data from the profile, switches marketing off,
 * deletes any waitlist row and writes the consent withdrawals; then the auth user (which holds the email) is
 * deleted. Picks stay on the public record under a deleted-xxxx name so the hash chain still verifies.
 */
export const deleteMyAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ ok: boolean }> => {
    const { userId, claims } = context;
    const email = typeof claims["email"] === "string" ? (claims["email"] as string) : null;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { error } = await supabaseAdmin.rpc("anonymise_account", {
      p_user: userId,
      p_email: email ?? "",
    });
    if (error) {
      console.error("anonymise_account failed", error);
      return { ok: false };
    }
    const { error: authError } = await supabaseAdmin.auth.admin.deleteUser(userId);
    if (authError) {
      console.error("deleteUser failed", authError);
      return { ok: false };
    }
    return { ok: true };
  });

/**
 * Gives the signed-in member their reserved Founding number once their email is confirmed. The database checks
 * everything (confirmed email, a reservation, a free number); this only calls it with the caller's own id.
 */
export const claimFoundingSpot = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ number: number | null }> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.rpc("claim_reserved_founding", {
      p_user: context.userId,
    });
    if (error) {
      console.error("claim founding failed", error.message);
      return { number: null };
    }
    if (data != null) {
      // Tell the support inbox once per member that a Founding spot was claimed (email confirmed, number assigned).
      const claims = context.claims as unknown as Record<string, unknown>;
      const email = typeof claims["email"] === "string" ? claims["email"] : "";
      const { data: profile } = await supabaseAdmin
        .from("profiles")
        .select("display_name, username")
        .eq("id", context.userId)
        .maybeSingle();
      const { notifySupportOnce } = await import("@/lib/support-notify.server");
      await notifySupportOnce({
        event: "founding_signup",
        key: `founding:${context.userId}`,
        subject: `New Founding Member #${data}: ${profile?.display_name || profile?.username || "member"}`,
        rows: [
          ["Founding number", String(data)],
          ["Name", profile?.display_name || "-"],
          ["Username", profile?.username || "-"],
          ["Email", email || "-"],
        ],
        replyTo: email || undefined,
      });
    }
    return { number: data ?? null };
  });

/**
 * Sign in with a username and password. Public (no session yet). The member's email is looked up and used on the
 * server only; the browser receives session tokens and nothing else.
 */
export const signInWithUsername = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    const o = (typeof input === "object" && input !== null ? input : {}) as {
      username?: unknown;
      password?: unknown;
    };
    return {
      username: typeof o.username === "string" ? o.username.slice(0, 40) : "",
      password: typeof o.password === "string" ? o.password : "",
    };
  })
  .handler(async ({ data }): Promise<UsernameSignInResult> => {
    const url = process.env["SUPABASE_URL"];
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
    if (!url || !key) return { ok: false, code: "unavailable" };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { createClient } = await import("@supabase/supabase-js");
    return runUsernameSignIn(data, {
      findProfile: async (username) => {
        const { data: p } = await supabaseAdmin
          .from("profiles")
          .select("id, is_banned")
          .eq("username", username)
          .maybeSingle();
        return p ? { id: p.id, isBanned: p.is_banned } : null;
      },
      emailFor: async (userId) => {
        const { data: u } = await supabaseAdmin.auth.admin.getUserById(userId);
        return u.user?.email ?? null;
      },
      signIn: async (email, password) => {
        const anon = createClient(url, key, {
          auth: { persistSession: false, autoRefreshToken: false },
        });
        const { data: s, error } = await anon.auth.signInWithPassword({ email, password });
        if (error || !s.session) return { error: error?.status ?? null };
        return { accessToken: s.session.access_token, refreshToken: s.session.refresh_token };
      },
    });
  });
