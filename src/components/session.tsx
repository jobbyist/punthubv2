/* eslint-disable react-refresh/only-export-components */
import type { AuthChangeEvent, Session, User } from "@supabase/supabase-js";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { supabase } from "@/integrations/supabase/client";
import { SESSION_BOOT_TIMEOUT_MS, settleWithin } from "@/lib/boot";
import { removeCurrentPushDevice } from "@/lib/push-notifications";
import { claimFoundingSpot } from "@/lib/accounts.functions";
import { notifyPointsChanged } from "@/lib/rewards-data";
import { isRepeat, mayRepeat, SESSION_REREAD_MS } from "@/lib/session-repeats";
import { forgetReads } from "@/lib/shared-read";
import { assignOnboardingVariant, trackRetentionCohort } from "@/lib/ab-testing";
import { useLocale } from "@/lib/i18n/provider";
import { isEnabledLocale } from "@/locales/config";
import { CONSENT_NOTICE_VERSION, readConsent, syncMissingConsentToAccount } from "@/lib/consent";
import type { Tables } from "@/integrations/supabase/types";

export type Profile = Pick<
  Tables<"profiles">,
  | "id"
  | "username"
  | "display_name"
  | "founding_number"
  | "language"
  | "role"
  | "referral_code"
  | "marketing_opt_in"
  | "is_banned"
> & { avatar_url?: string | null };

type SessionValue = {
  /** True until the first session and profile lookup has finished. */
  loading: boolean;
  user: User | null;
  /** Null when signed out, or signed in but still to complete onboarding. */
  profile: Profile | null;
  isSignedIn: boolean;
  isAdmin: boolean;
  /** The sign-in email has been confirmed (by a code or link). */
  emailConfirmed: boolean;
  /** Two-factor sign-in is on. Null until known. */
  hasMfa: boolean | null;
  /** Re-reads the user and their factors after a confirmation or a two-factor change. */
  refreshSecurity: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
};

const SessionContext = createContext<SessionValue | null>(null);

const PROFILE_COLUMNS =
  "id, username, display_name, founding_number, language, role, referral_code, marketing_opt_in, is_banned, avatar_url";

export function SessionProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [hasMfa, setHasMfa] = useState<boolean | null>(null);
  const { locale, setLocale } = useLocale();

  // Profile language wins over the cookie and Accept-Language once the profile has loaded.
  const profileLanguage = profile?.language;
  useEffect(() => {
    if (profileLanguage && profileLanguage !== locale && isEnabledLocale(profileLanguage)) {
      setLocale(profileLanguage);
    }
  }, [profileLanguage, locale, setLocale]);

  // The member this page last took in, so the sign-in service repeating itself does not reload the whole page.
  const known = useRef<{ user: User | null; at: number }>({ user: null, at: 0 });
  const takeSession = useCallback((next: Session | null, event: AuthChangeEvent | null) => {
    const user = next?.user ?? null;
    if (isRepeat(known.current, user, event, Date.now())) return;
    if (known.current.user?.id !== user?.id) forgetReads();
    known.current = { user, at: Date.now() };
    setSession(next);
  }, []);

  const lastProfile = useRef<{
    userId: string | null;
    at: number;
    state: "waiting" | "found" | "none";
    done: Promise<void>;
  } | null>(null);
  /** `again: false` joins a read that is under way, or keeps a profile read in the last few minutes. */
  const loadProfile = useCallback(async (userId: string | null, again = true) => {
    const last = lastProfile.current;
    if (
      !again &&
      userId &&
      last?.userId === userId &&
      last.state !== "none" &&
      // A read that got stuck is only joined for a moment.
      Date.now() - last.at < (last.state === "waiting" ? 10_000 : SESSION_REREAD_MS)
    )
      return last.done;
    const read: NonNullable<typeof lastProfile.current> = {
      userId,
      at: Date.now(),
      state: "waiting",
      done: Promise.resolve(),
    };
    lastProfile.current = read;
    if (!userId) {
      setProfile(null);
      return;
    }
    read.done = (async () => {
      try {
        const { data } = await supabase
          .from("profiles")
          .select(PROFILE_COLUMNS)
          .eq("id", userId)
          .maybeSingle();
        read.state = data ? "found" : "none";
        // A newer read (another member, or a change just saved) has the last word.
        if (lastProfile.current !== read) return;
        // avatar_url is not in the generated types until types.ts is regenerated.
        setProfile((data as unknown as Profile | null) ?? null);
      } catch (error) {
        read.state = "none";
        throw error;
      }
    })();
    return read.done;
  }, []);

  useEffect(() => {
    let active = true;

    // A signed-out visitor must always reach the signed-out UI. getSession can hang (installed PWAs) or reject, so it
    // gets a deadline and a signed-out fallback; a late answer still arrives through onAuthStateChange below.
    void (async () => {
      const { value } = await settleWithin(
        supabase.auth.getSession().then(({ data }) => data.session),
        SESSION_BOOT_TIMEOUT_MS,
        null as Session | null,
      );
      if (!active) return;
      takeSession(value, null);
      await settleWithin(
        loadProfile(value?.user.id ?? null, false),
        SESSION_BOOT_TIMEOUT_MS,
        undefined,
      );
      if (active) setLoading(false);
    })();

    const { data: sub } = supabase.auth.onAuthStateChange((event, next) => {
      takeSession(next, event);
      // Defer: calling supabase inside this callback can deadlock the auth client.
      setTimeout(() => {
        void loadProfile(next?.user.id ?? null, !mayRepeat(event));
      }, 0);
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [loadProfile, takeSession]);

  const loadFactors = useCallback(async () => {
    const { data } = await supabase.auth.mfa.listFactors();
    setHasMfa(data ? data.totp.some((f) => f.status === "verified") : null);
  }, []);

  const userId = session?.user.id ?? null;
  const activeUserId = session?.user?.id;
  const activeUserCreatedAt = session?.user?.created_at;
  const onboardingExperiment = session?.user?.user_metadata?.["onboarding_experiment"];
  const onboardingVariant = session?.user?.user_metadata?.["onboarding_variant"];
  useEffect(() => {
    if (!activeUserId || !activeUserCreatedAt) return;
    void assignOnboardingVariant(activeUserId, {
      onboarding_experiment: onboardingExperiment,
      onboarding_variant: onboardingVariant,
    }).then((variant) => {
      trackRetentionCohort(activeUserCreatedAt, variant, activeUserId);
    });
  }, [activeUserId, activeUserCreatedAt, onboardingExperiment, onboardingVariant]);
  useEffect(() => {
    if (!userId) return;
    const choice = readConsent();
    if (choice?.noticeVersion === CONSENT_NOTICE_VERSION) void syncMissingConsentToAccount(choice);
  }, [userId]);
  useEffect(() => {
    if (!userId) return setHasMfa(null);
    void loadFactors();
  }, [userId, loadFactors]);

  const refreshSecurity = useCallback(async () => {
    // getUser asks the server, so a just-confirmed email shows up straight away.
    const { data } = await supabase.auth.getUser();
    if (data.user) {
      known.current = { user: data.user, at: Date.now() };
      setSession((s) => (s ? { ...s, user: data.user } : s));
    }
    await loadFactors();
  }, [loadFactors]);

  // A member whose email is confirmed and who has no Founding number may have one reserved from early access.
  const confirmed = !!session?.user.email_confirmed_at;
  const needsClaim = !!profile && profile.founding_number === null && confirmed;
  useEffect(() => {
    if (!needsClaim || !userId) return;
    const key = `puntr:claim:${userId}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      // Private mode: try once per page load.
    }
    void claimFoundingSpot().then((r) => {
      if (r.number !== null) void loadProfile(userId);
    });
  }, [needsClaim, userId, loadProfile]);

  // A confirmed member may be owed the one-off email-confirmation points. Idempotent; the database decides.
  const canSyncPoints = !!profile && confirmed;
  useEffect(() => {
    if (!canSyncPoints || !userId) return;
    const key = `puntr:points:${userId}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      // Private mode: try once per page load.
    }
    void supabase.rpc("sync_my_points").then(({ data }) => {
      if (data && data > 0) notifyPointsChanged();
    });
  }, [canSyncPoints, userId]);

  const signOut = useCallback(async () => {
    await removeCurrentPushDevice().catch((error) => {
      console.warn(
        "[Puntr PWA] Could not remove this device push subscription before sign-out",
        error,
      );
    });
    await supabase.auth.signOut();
    takeSession(null, "SIGNED_OUT");
    void loadProfile(null);
  }, [loadProfile, takeSession]);

  const refreshProfile = useCallback(() => loadProfile(userId), [loadProfile, userId]);

  const value = useMemo<SessionValue>(
    () => ({
      loading,
      user: session?.user ?? null,
      profile,
      isSignedIn: !!profile,
      isAdmin: profile?.role === "admin" && !profile.is_banned,
      emailConfirmed: !!session?.user.email_confirmed_at,
      hasMfa,
      refreshSecurity,
      signOut,
      refreshProfile,
    }),
    [loading, session, profile, hasMfa, signOut, refreshProfile, refreshSecurity],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used inside SessionProvider");
  return ctx;
}
