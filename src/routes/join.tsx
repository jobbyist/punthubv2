import { PageArt } from "@/components/motion/page-art";
import { createFileRoute, Link, useNavigate, useRouter } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { ReferralInviteHero } from "@/components/auth/referral-invite-hero";
import { getReferralPreview, type ReferralPreview } from "@/lib/referral-preview.functions";
import { Trans, useTranslation } from "react-i18next";

import { MfaChallenge } from "@/components/mfa-challenge";
import { attributionPayload } from "@/lib/signup-attribution";
import { RgNotice } from "@/components/rg-notice";
import { FestiveStep } from "@/components/onboarding/festive-step";
import { PickStep } from "@/components/onboarding/pick-step";
import { PendingTicket } from "@/components/picks/pending-ticket";
import { pendingPicks, type PickDraft } from "@/lib/quick-picks";
import { LeagueStep } from "@/components/onboarding/league-step";
import { FavouritesStep } from "@/components/onboarding/favourites-step";
import { JoinProgress } from "@/components/onboarding/join-progress";
import { PlanStep } from "@/components/onboarding/plan-step";
import { WELCOME_FLAG } from "@/components/onboarding/welcome-celebration";
import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { supabase } from "@/integrations/supabase/client";
import {
  completeSignup,
  flagUnderageSignup,
  isUnderageSignup,
  signInWithUsername,
} from "@/lib/accounts.functions";
import { analytics, trackEvent } from "@/lib/analytics";
import { parseIdentifier } from "@/lib/identifier";
import { mfaRequired } from "@/lib/mfa";
import { validatePassword } from "@/lib/password";
import { claimAmbassadorClick } from "@/lib/ambassadors/capture";
import { forgetRef, rememberRef, storedRef } from "@/lib/ref-store";
import { joinLeague } from "@/lib/leagues-data";
import { isInLeague, loadFestiveCampaign } from "@/lib/festive-campaign";
import { forgetPendingLeague, pendingLeague } from "@/lib/pool-move";
import { isAdultOn, validDob } from "@/lib/dob";
import { safeNext } from "@/lib/email/auth-emails";
import { headT } from "@/lib/i18n/head";
import { useLocale } from "@/lib/i18n/provider";
import { needsOnboardingFavourites } from "@/lib/onboarding";
import { isInAppBrowser, leagueCodeFromNext } from "@/lib/onboarding-arrival";
import { isValidPhone } from "@/lib/phone";

export const Route = createFileRoute("/join")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { ref?: string; next?: string; mode?: "signin" | "create" } => ({
    ...(typeof search["ref"] === "string" && /^[A-Za-z0-9_-]{4,32}$/.test(search["ref"])
      ? { ref: search["ref"] }
      : {}),
    ...(typeof search["next"] === "string" ? { next: search["next"].slice(0, 200) } : {}),
    ...(search["mode"] === "signin" || search["mode"] === "create" ? { mode: search["mode"] } : {}),
  }),
  head: ({ match }) => {
    const t = headT(match.context.locale, "auth");
    return {
      links: [{ rel: "canonical", href: "https://puntr.co.za/join" }],
      meta: [
        { title: t("meta.title") },
        { name: "description", content: t("meta.description") },
        { property: "og:title", content: t("meta.ogTitle") },
        { property: "og:description", content: t("meta.description") },
      ],
    };
  },
  component: Join,
});

type Step =
  | "email"
  | "code"
  | "mfa"
  | "onboarding"
  | "league"
  | "pick"
  | "favourites"
  | "plan"
  | "festive"
  | "done"
  | "blocked";
type CodeKind = "email" | "signup";

const RESEND_SECONDS = 30;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function Join() {
  const { t } = useTranslation("auth");
  const { ref, next, mode } = Route.useSearch();
  const navigate = useNavigate();
  // Discover is the home base after signing in (and the PWA start page), unless a page sent the member here.
  const returnTo = safeNext(next, "/discover");
  // Sign-ups that started on a league invite join it and go straight to their first picks (LeagueStep).
  const leagueCode = leagueCodeFromNext(returnTo);
  const { user, profile, loading, refreshProfile } = useSession();

  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [codeKind, setCodeKind] = useState<CodeKind>("email");
  const [mfaTick, setMfaTick] = useState(0);
  const [foundingNumber, setFoundingNumber] = useState<number | null>(null);
  // A brand-new member sees the welcome screen with their first moves; a returning member goes straight back.
  const [justJoined, setJustJoined] = useState(false);
  // Picks tapped before signing up (homepage or Matchday Hub). They wait on this device and are locked in the last step.
  const [waiting, setWaiting] = useState<PickDraft[]>([]);
  useEffect(() => setWaiting(pendingPicks()), []);
  const [cleanRef, setCleanRef] = useState<string | null>(null);
  const [referralPreview, setReferralPreview] = useState<ReferralPreview | null>(null);
  const referralViewTracked = useRef(false);
  useEffect(() => {
    if (ref) rememberRef(ref);
    const saved = (ref ?? storedRef())?.trim().slice(0, 32) ?? null;
    setCleanRef(saved && saved.length >= 4 ? saved : null);
  }, [ref]);
  useEffect(() => {
    if (!cleanRef) {
      setReferralPreview(null);
      return;
    }
    let active = true;
    void getReferralPreview({ data: { ref: cleanRef } })
      .then((preview) => {
        if (active) setReferralPreview(preview);
      })
      .catch(() => {
        if (active) setReferralPreview({ code: cleanRef, valid: false });
      });
    return () => {
      active = false;
    };
  }, [cleanRef]);
  useEffect(() => {
    if (!cleanRef || referralViewTracked.current || !referralPreview) return;
    referralViewTracked.current = true;
    trackEvent("referral_landing_viewed", {
      ref: cleanRef,
      valid: referralPreview.valid,
      has_username: !!referralPreview.referrerUsername,
    });
  }, [cleanRef, referralPreview]);
  // Have the personalised feed ready before the last step is finished.
  const router = useRouter();
  useEffect(() => {
    if (step === "plan" || step === "league" || step === "pick")
      void router.preloadRoute({ to: "/discover" }).catch(() => {});
  }, [step, router]);

  // Follow the session: a member with two-factor on must pass it first; then a profile means done, and no
  // profile means onboarding.
  useEffect(() => {
    if (loading) return;
    let active = true;
    void (async () => {
      if (user && (await mfaRequired())) {
        if (active) setStep("mfa");
        return;
      }
      if (!active) return;
      if (profile) {
        setFoundingNumber((n) => n ?? profile.founding_number);
        // Favourites are a required step: a new member who left before saving them is brought back to it.
        if (!justJoined && user && (await needsOnboardingFavourites(user.id, user.created_at))) {
          if (!active) return;
          // Someone who left before locking the pick they signed up with goes back to that pick.
          const resume: Step = pendingPicks().length > 0 ? "pick" : "favourites";
          setStep((s) =>
            s === "plan" || s === "festive" || s === "league" || s === "pick" ? s : resume,
          );
          setJustJoined(true);
          return;
        }
        if (!active) return;
        // A member who has just created their profile carries on through the favourites and plan steps.
        setStep((s) =>
          s === "favourites" || s === "plan" || s === "festive" || s === "league" || s === "pick"
            ? s
            : "done",
        );
        rememberAccount();
        if (!justJoined) void navigate({ to: returnTo as never });
      } else if (user) {
        setEmail((e) => e || user.email || "");
        const underage = await isUnderageSignup().catch(() => false);
        if (!active) return;
        setStep((s) =>
          underage ? "blocked" : s === "email" || s === "code" || s === "mfa" ? "onboarding" : s,
        );
      }
    })();
    return () => {
      active = false;
    };
  }, [loading, profile, user, mfaTick, navigate, returnTo, justJoined]);

  const finish = async () => {
    trackEvent("onboarding_step", { step: "complete", action: "completed" });
    try {
      window.sessionStorage.setItem(WELCOME_FLAG, String(foundingNumber ?? 0));
    } catch {
      /* the celebration is optional */
    }
    // Referral invitees are enrolled in the live Festive League after completing every onboarding step.
    if (cleanRef) {
      try {
        const campaign = await loadFestiveCampaign();
        if (campaign && !(await isInLeague(campaign.invite_code))) {
          await joinLeague(campaign.invite_code, cleanRef);
          trackEvent("league_joined", { via: "festive_referral_onboarding" });
        }
      } catch (error) {
        // Do not strand a new member on the signup flow if the campaign is unavailable or temporarily full.
        console.error("Festive League auto-join failed", error);
      }
    }
    // A new member who came from a Mini-League invite is joined to it straight away, without a second tap.
    const pending = pendingLeague();
    if (pending) {
      void joinLeague(pending, storedRef())
        .then((id) => {
          forgetPendingLeague();
          forgetRef();
          trackEvent("league_joined", { via: "invite_link", method: "after_signup" });
          void navigate({ to: "/leagues/$leagueId", params: { leagueId: id }, replace: true });
        })
        .catch(() => {
          // The invite page explains what went wrong (full, replaced link) and offers Join again.
          forgetPendingLeague();
          void navigate({ to: "/l/$code", params: { code: pending }, replace: true });
        });
      return;
    }
    // A new captain who started "Bring your pool" before signing up goes back to finish it.
    if (returnTo.startsWith("/pools")) {
      void navigate({ to: returnTo as never, replace: true });
      return;
    }
    void navigate({ to: "/discover", replace: true });
  };
  // A league join that fails (full, on a break, league limit) carries on with the normal steps.
  const [leagueFailed, setLeagueFailed] = useState(false);
  const toFavourites = useCallback(() => {
    setLeagueFailed(true);
    setStep("favourites");
  }, []);

  const stepIndex =
    step === "email"
      ? 0
      : step === "code" || step === "mfa"
        ? 1
        : step === "onboarding"
          ? 2
          : step === "favourites" || step === "league" || step === "pick"
            ? 3
            : step === "plan" || step === "festive"
              ? 4
              : 5;
  const showProgress =
    step === "code" ||
    step === "onboarding" ||
    step === "favourites" ||
    step === "plan" ||
    step === "festive" ||
    step === "league" ||
    step === "pick" ||
    (step === "email" && mode !== "signin");

  return (
    <div className="relative mx-auto max-w-xl px-4 py-10 sm:px-6 sm:py-14">
      <PageArt
        kind="podium"
        className="absolute right-4 top-6 hidden h-20 w-32 opacity-80 sm:right-6 sm:block"
      />
      <h1 className="puntr-rise text-3xl">{t("join.title")}</h1>
      <p className="puntr-rise mt-1 text-sm text-muted-foreground">{t("join.subtitle")}</p>

      {showProgress && (
        <JoinProgress
          current={stepIndex}
          path={
            leagueCode && !leagueFailed
              ? "league"
              : waiting.length > 0 && !leagueFailed
                ? "pick"
                : "full"
          }
        />
      )}

      {(step === "email" || step === "code") && (
        <PendingTicket picks={waiting} className="puntr-rise mt-6" />
      )}

      {step === "email" && cleanRef && (
        <ReferralInviteHero code={cleanRef} preview={referralPreview} />
      )}

      <div key={step} className="puntr-rise card-surface mt-6 p-5 sm:p-6">
        {step === "email" && (
          <AuthStep
            initialMode={
              ref || cleanRef ? "create" : (mode ?? (hasAccountOnDevice() ? "signin" : "create"))
            }
            referralCode={cleanRef}
            redirectTo={returnTo}
            onNeedsCode={(e, kind) => {
              setEmail(e);
              setCodeKind(kind);
              setStep("code");
            }}
          />
        )}
        {step === "code" && (
          <CodeStep
            email={email}
            kind={codeKind}
            redirectTo={returnTo}
            onChangeEmail={() => setStep("email")}
            onVerified={() => setMfaTick((n) => n + 1)}
          />
        )}
        {step === "mfa" && (
          <MfaChallenge
            onVerified={() => setMfaTick((n) => n + 1)}
            onCancel={() => {
              void supabase.auth.signOut();
              setStep("email");
            }}
          />
        )}
        {step === "blocked" && (
          <div className="space-y-4">
            <p role="alert" className="text-sm">
              {t("join.error.under18")}
            </p>
            <Button asChild variant="outline">
              <Link to="/">{t("join.blocked.home")}</Link>
            </Button>
          </div>
        )}
        {step === "onboarding" && (
          <OnboardingStep
            onBlocked={() => setStep("blocked")}
            onDone={async (n) => {
              setJustJoined(true);
              setFoundingNumber(n);
              // Set before the profile arrives, so the session effect keeps the member on the next step.
              setStep(leagueCode ? "league" : pendingPicks().length > 0 ? "pick" : "favourites");
              await refreshProfile();
            }}
          />
        )}
        {step === "league" && leagueCode && (
          <LeagueStep
            code={leagueCode}
            onNext={() => (pendingPicks().length > 0 ? setStep("pick") : void finish())}
            onFallback={toFavourites}
          />
        )}
        {step === "pick" && <PickStep onNext={() => void finish()} />}
        {step === "favourites" && <FavouritesStep onNext={() => setStep("plan")} />}
        {step === "plan" && (
          // Members joining a friend's league from an invite skip the Festive League offer and land in that league.
          <PlanStep
            onNext={() => (pendingLeague() || cleanRef ? void finish() : setStep("festive"))}
          />
        )}
        {step === "festive" && <FestiveStep onNext={finish} />}
      </div>

      {step === "email" && cleanRef && (
        <div className="grid gap-3 pt-6 sm:grid-cols-3">
          <div className="rounded-xl border border-border bg-card/60 p-4 text-center">
            <div className="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-primary">
              <span aria-hidden="true">🛡️</span>
            </div>
            <h3 className="text-sm font-bold">100% Free to Play</h3>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              No credit card, no deposits, and no money needed. Puntr is purely a game of skill.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card/60 p-4 text-center">
            <div className="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-primary">
              <span aria-hidden="true">🕒</span>
            </div>
            <h3 className="text-sm font-bold">Timestamped at Kick-off</h3>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Every prediction is locked before the whistle and stored on a tamper-proof public
              record.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card/60 p-4 text-center">
            <div className="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-primary">
              <span aria-hidden="true">⚔️</span>
            </div>
            <h3 className="text-sm font-bold">Duels &amp; Mini-Leagues</h3>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Compete 1-on-1 with your friends or join free monthly Mini-Leagues for real voucher
              prizes.
            </p>
          </div>
        </div>
      )}
      <RgNotice variant="compact" className="mt-6" />
    </div>
  );
}

function LegalLinks({ i18nKey }: { i18nKey: string }) {
  const { t } = useTranslation("auth");
  return (
    <Trans
      t={t}
      i18nKey={i18nKey}
      components={{
        1: <Link to="/terms" className="underline" target="_blank" />,
        2: <Link to="/privacy" className="underline" target="_blank" />,
      }}
    />
  );
}

/** Remembers (on this device only) that someone has signed in here, so /join opens on Sign in next time. */
const ACCOUNT_KEY = "puntr:has-account";
function rememberAccount() {
  try {
    window.localStorage.setItem(ACCOUNT_KEY, "1");
  } catch {
    // Storage blocked: the form just opens on Create account.
  }
}
function hasAccountOnDevice() {
  try {
    return typeof window !== "undefined" && window.localStorage.getItem(ACCOUNT_KEY) === "1";
  } catch {
    return false;
  }
}

function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.2C12.4 13.6 17.7 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.1 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.4c-.5 2.9-2.1 5.3-4.5 6.9l7.3 5.7c4.3-4 6.9-9.9 6.9-17z"
      />
      <path
        fill="#FBBC05"
        d="M10.5 28.6A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.1.8-4.6l-7.9-6.2A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.2z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.3-5.7c-2 1.4-4.6 2.3-8.6 2.3-6.3 0-11.6-4.1-13.5-9.9l-7.9 6.2C6.5 42.6 14.6 48 24 48z"
      />
    </svg>
  );
}

// Supabase answers these when an emailed code is requested for an address with no account. They are treated as
// success so the screen never reveals whether an address is registered.
const NO_ACCOUNT_CODES = new Set(["otp_disabled", "signup_disabled", "user_not_found"]);

function AuthStep({
  onNeedsCode,
  redirectTo,
  initialMode,
  referralCode,
}: {
  onNeedsCode: (email: string, kind: CodeKind) => void;
  redirectTo: string;
  initialMode: "create" | "signin";
  referralCode: string | null;
}) {
  const { t } = useTranslation("auth");
  const [mode, setMode] = useState<"create" | "signin">(initialMode);
  // New members get the shortest path (no password to invent); returning members usually have a password.
  const [method, setMethod] = useState<"password" | "code">(
    initialMode === "create" ? "code" : "password",
  );
  useEffect(() => {
    if (initialMode === "create") {
      setMode("create");
      setMethod("code");
    }
  }, [initialMode]);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const create = mode === "create";
  const usesPassword = method === "password";
  const redirectOption =
    typeof window === "undefined"
      ? {}
      : { emailRedirectTo: `${window.location.origin}${redirectTo}` };

  // Google blocks its sign-in inside the Facebook, Instagram and TikTok in-app browsers, where most ad clicks open.
  // Read after mount so the server render and the first client render match.
  const [inApp, setInApp] = useState(false);
  useEffect(() => setInApp(isInAppBrowser(navigator.userAgent)), []);

  const google = async () => {
    setError(null);
    const { error: err } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(redirectTo)}${referralCode ? `&ref=${encodeURIComponent(referralCode)}` : ""}`,
      },
    });
    if (err) setError(t("join.error.oauth"));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const id = parseIdentifier(identifier);
    const email = id.kind === "email" ? id.value : "";
    const username = id.kind === "username" ? id.value : "";

    // Creating an account always needs an email; the database assigns a unique username after verification.
    if (create && id.kind !== "email") return setError(t("join.error.email"));
    if (create) {
      if (usesPassword) {
        const problem = validatePassword(password, email);
        if (problem) return setError(t(`join.error.password.${problem}`));
      }
    } else if (id.kind === "invalid") {
      return setError(t(usesPassword ? "join.error.identifier" : "join.error.email"));
    } else if (!usesPassword && id.kind !== "email") {
      return setError(t("join.error.email"));
    } else if (usesPassword && !password) {
      return setError(t("join.error.credentials"));
    }

    setBusy(true);
    try {
      // Passwordless: a code and a link arrive in the same email. Signing up this way needs no password.
      if (!usesPassword) {
        if (create) analytics.joinStarted();
        const { error: err } = await supabase.auth.signInWithOtp({
          email,
          options: { shouldCreateUser: create, ...redirectOption },
        });
        if (err && !(err.code && NO_ACCOUNT_CODES.has(err.code))) {
          return setError(err.status === 429 ? t("join.error.rate") : t("join.error.generic"));
        }
        return onNeedsCode(email, "email");
      }

      if (create) {
        analytics.joinStarted();
        const { data, error: err } = await supabase.auth.signUp({
          email,
          password,
          options: { ...redirectOption },
        });
        if (err) {
          if (err.status === 429) return setError(t("join.error.rate"));
          if (err.code === "user_already_exists" || /already/i.test(err.message)) {
            return setError(t("join.error.exists"));
          }
          return setError(t("join.error.generic"));
        }
        // No session means the project still asks for email confirmation: carry on with the emailed code.
        if (!data.session) onNeedsCode(email, "signup");
        return;
      }

      // Sign in with a password: by email directly, by username through the server.
      if (id.kind === "email") {
        const { error: err } = await supabase.auth.signInWithPassword({ email, password });
        if (err?.code === "email_not_confirmed") {
          // Signed up but never confirmed: send a fresh code and continue on the code step.
          const { error: resendErr } = await supabase.auth.resend({
            type: "signup",
            email,
            options: { ...redirectOption },
          });
          if (resendErr) {
            setError(resendErr.status === 429 ? t("join.error.rate") : t("join.error.generic"));
            return;
          }
          return onNeedsCode(email, "signup");
        }
        if (err) setError(err.status === 429 ? t("join.error.rate") : t("join.error.credentials"));
        return;
      }
      const r = await signInWithUsername({ data: { username, password } });
      if (!r.ok) {
        return setError(
          r.code === "rate"
            ? t("join.error.rate")
            : r.code === "unavailable"
              ? t("join.error.generic")
              : t("join.error.credentials"),
        );
      }
      const { error: err } = await supabase.auth.setSession({
        access_token: r.accessToken,
        refresh_token: r.refreshToken,
      });
      if (err) setError(t("join.error.generic"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div
        className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1"
        role="group"
        aria-label={t("join.mode.label")}
      >
        {(["create", "signin"] as const).map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={mode === m}
            onClick={() => {
              setMode(m);
              setMethod(m === "create" ? "code" : "password");
              setError(null);
            }}
            className={`rounded-md px-4 py-2 text-sm font-semibold transition-colors ${
              mode === m
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {t(`join.mode.${m}`)}
          </button>
        ))}
      </div>

      {inApp ? (
        <p className="rounded-2xl border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
          {t("join.inAppNote")}
        </p>
      ) : (
        <>
          {referralCode && (
            <p className="text-center text-xs font-semibold text-primary">
              Recommended · Instant 1-Tap Invite Activation
            </p>
          )}
          <Button
            type="button"
            variant="outline"
            className="h-11 w-full gap-2"
            onClick={() => void google()}
          >
            <GoogleLogo /> {t("join.google")}
          </Button>
          <p className="text-center text-xs text-muted-foreground">{t("join.or")}</p>
        </>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="j-email">
          {!create && usesPassword ? t("join.emailStep.identifier") : t("join.emailStep.label")}
        </Label>
        <Input
          id="j-email"
          name={!create && usesPassword ? "username" : "email"}
          className="h-11"
          type={!create && usesPassword ? "text" : "email"}
          autoComplete={!create && usesPassword ? "username" : "email"}
          inputMode="email"
          autoCapitalize="none"
          placeholder={
            !create && usesPassword
              ? t("join.emailStep.identifierPlaceholder")
              : t("join.emailStep.placeholder")
          }
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
        />
      </div>

      {usesPassword ? (
        <div className="space-y-1.5">
          <Label htmlFor="j-password">{t("join.passwordStep.label")}</Label>
          <PasswordInput
            id="j-password"
            name="password"
            className="h-11"
            autoComplete={create ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {create ? (
            <p className="text-xs text-muted-foreground">{t("join.passwordStep.hint")}</p>
          ) : (
            <p className="text-xs">
              <Link
                to="/reset-password"
                search={{ next: redirectTo }}
                className="font-semibold text-primary hover:underline"
              >
                {t("join.forgot")}
              </Link>
            </p>
          )}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">{t("join.method.codeHint")}</p>
      )}
      <button
        type="button"
        onClick={() => {
          setMethod(usesPassword ? "code" : "password");
          setError(null);
        }}
        className="text-xs font-semibold text-primary hover:underline"
      >
        {usesPassword ? t("join.method.switchToCode") : t("join.method.switchToPassword")}
      </button>
      {create && (
        <p className="text-xs text-muted-foreground">
          <LegalLinks i18nKey="join.emailStep.terms" />
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" disabled={busy} className="h-11 w-full">
        {busy
          ? t("join.emailStep.sending")
          : !usesPassword
            ? t("join.emailStep.sendCode")
            : create
              ? t("join.emailStep.create")
              : t("join.emailStep.signin")}
      </Button>
      {create && referralCode && (
        <p className="flex items-center justify-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
          <span aria-hidden="true">🔒</span>
          Referral code {referralCode} attached to your registration
        </p>
      )}
    </form>
  );
}

function CodeStep({
  email,
  kind,
  redirectTo,
  onChangeEmail,
  onVerified,
}: {
  email: string;
  kind: CodeKind;
  redirectTo: string;
  onChangeEmail: () => void;
  onVerified: () => void;
}) {
  const { t } = useTranslation("auth");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(RESEND_SECONDS);
  const submitted = useRef(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  const verify = async (token: string) => {
    if (busy || token.length !== 6) return;
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.auth.verifyOtp({ email, token, type: kind });
    setBusy(false);
    if (err) {
      submitted.current = false;
      return setError(err.status === 429 ? t("join.error.rate") : t("join.error.code"));
    }
    analytics.otpVerified();
    onVerified();
  };

  const resend = async () => {
    setError(null);
    const { error: err } =
      kind === "signup"
        ? await supabase.auth.resend({
            type: "signup",
            email,
            options: { emailRedirectTo: `${window.location.origin}${redirectTo}` },
          })
        : await supabase.auth.signInWithOtp({
            email,
            options: {
              shouldCreateUser: false,
              emailRedirectTo: `${window.location.origin}${redirectTo}`,
            },
          });
    if (err) return setError(err.status === 429 ? t("join.error.rate") : t("join.error.generic"));
    setCooldown(RESEND_SECONDS);
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void verify(code);
      }}
      className="space-y-4"
    >
      <h2 className="text-xl">{t("join.codeStep.title")}</h2>
      <p className="text-sm text-muted-foreground">{t("join.codeStep.body", { email })}</p>
      <InputOTP
        maxLength={6}
        value={code}
        inputMode="numeric"
        autoComplete="one-time-code"
        autoFocus
        onChange={setCode}
        onComplete={(v) => {
          if (submitted.current) return;
          submitted.current = true;
          void verify(v);
        }}
      >
        <InputOTPGroup>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <InputOTPSlot key={i} index={i} />
          ))}
        </InputOTPGroup>
      </InputOTP>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" disabled={busy || code.length !== 6} className="w-full">
        {busy ? t("join.codeStep.verifying") : t("join.codeStep.verify")}
      </Button>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <button
          type="button"
          onClick={() => void resend()}
          disabled={cooldown > 0}
          className="underline disabled:no-underline disabled:opacity-60"
        >
          {cooldown > 0
            ? t("join.codeStep.resendIn", { seconds: cooldown })
            : t("join.codeStep.resend")}
        </button>
        <button type="button" onClick={onChangeEmail} className="underline">
          {t("join.codeStep.change")}
        </button>
      </div>
    </form>
  );
}

function OnboardingStep({
  onDone,
  onBlocked,
}: {
  onDone: (founding: number | null) => void | Promise<void>;
  onBlocked: () => void;
}) {
  const { t } = useTranslation("auth");
  const navigate = useNavigate();
  const { locale } = useLocale();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [dob, setDob] = useState("");
  const [adult, setAdult] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [marketingEmail, setMarketingEmail] = useState(false);
  const [marketingWhatsapp, setMarketingWhatsapp] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!firstName.trim() || !lastName.trim()) return setError(t("join.error.nameRequired"));
    if (phone.trim() && !isValidPhone(phone)) return setError(t("join.error.phone"));
    if (!validDob(dob)) return setError(t("join.error.dobInvalid"));
    if (!isAdultOn(dob)) {
      // Blocked in the browser. The only call made marks the account as under 18; the date is not sent.
      setBusy(true);
      await flagUnderageSignup().catch(() => null);
      await supabase.auth.signOut({ scope: "local" });
      setBusy(false);
      onBlocked();
      return;
    }
    if (!adult) return setError(t("join.error.ageRequired"));
    if (!accepted) return setError(t("join.error.consentRequired"));
    setBusy(true);
    const result = await completeSignup({
      data: {
        username: "",
        dateOfBirth: dob,
        language: locale,
        firstName,
        lastName,
        phone,
        marketingEmail,
        marketingWhatsapp,
        ref: storedRef(),
        attribution: attributionPayload(storedRef()),
      },
    }).catch((error: unknown) => {
      // Keep the member-facing message generic, but retain the server-function failure for production diagnosis.
      console.error("signup profile completion failed", error);
      return null;
    });
    setBusy(false);

    if (!result) return setError(t("join.error.generic"));
    if (!result.ok) {
      if (result.code === "under_18") {
        await supabase.auth.signOut({ scope: "local" });
        onBlocked();
        return;
      }
      if (result.code === "username_taken") return setError(t("join.error.usernameTaken"));
      if (result.code === "invalid_username") return setError(t("join.error.usernameInvalid"));
      if (result.code === "already_has_profile") {
        void navigate({ to: "/predictions" });
        return;
      }
      return setError(t("join.error.generic"));
    }
    await claimAmbassadorClick().catch(() => {});
    forgetRef();
    analytics.profileCreated();
    analytics.signupCompleted(result.foundingNumber !== null);
    await onDone(result.foundingNumber);
  };

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <div>
        <h2 className="text-xl">{t("join.onboarding.title")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("join.onboarding.subtitle")}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="o-first">{t("join.onboarding.firstName")}</Label>
          <Input
            id="o-first"
            name="given-name"
            autoComplete="given-name"
            autoCapitalize="words"
            maxLength={80}
            required
            className="h-11"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="o-last">{t("join.onboarding.lastName")}</Label>
          <Input
            id="o-last"
            name="family-name"
            autoComplete="family-name"
            autoCapitalize="words"
            maxLength={80}
            required
            className="h-11"
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="o-phone">{t("join.onboarding.phone")}</Label>
        <Input
          id="o-phone"
          name="tel"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          maxLength={20}
          placeholder={t("join.onboarding.phonePlaceholder")}
          className="h-11"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
        <p className="text-xs text-muted-foreground">{t("join.onboarding.phoneHint")}</p>
      </div>

      <div className="rounded-xl border border-primary/20 bg-primary/5 p-4">
        <p className="text-sm font-semibold">{t("join.onboarding.usernameAutoTitle")}</p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          {t("join.onboarding.usernameAutoBody")}
        </p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="o-dob">{t("join.onboarding.dob")}</Label>
        <Input
          id="o-dob"
          name="bday"
          type="date"
          autoComplete="bday"
          min="1900-01-01"
          max={new Date().toISOString().slice(0, 10)}
          value={dob}
          onChange={(e) => setDob(e.target.value)}
        />
        <p className="text-xs text-muted-foreground">{t("join.onboarding.dobHint")}</p>
      </div>

      <div className="space-y-3">
        <div className="flex items-start gap-3">
          <Checkbox id="o-age" checked={adult} onCheckedChange={(v) => setAdult(v === true)} />
          <Label htmlFor="o-age" className="text-sm font-normal leading-snug">
            {t("join.onboarding.age")}
          </Label>
        </div>
        <div className="flex items-start gap-3">
          <Checkbox
            id="o-accept"
            checked={accepted}
            onCheckedChange={(v) => setAccepted(v === true)}
          />
          <Label htmlFor="o-accept" className="text-sm font-normal leading-snug">
            <LegalLinks i18nKey="join.onboarding.accept" />
          </Label>
        </div>
        {/* Two separate, unticked boxes. Marketing is never a condition of joining. */}
        <p className="pt-2 text-xs font-bold text-muted-foreground">
          {t("join.onboarding.optional")}
        </p>
        <div className="flex items-start gap-3">
          <Checkbox
            id="o-mail"
            checked={marketingEmail}
            onCheckedChange={(v) => setMarketingEmail(v === true)}
          />
          <Label htmlFor="o-mail" className="text-sm font-normal leading-snug">
            {t("join.onboarding.marketingEmail")}
          </Label>
        </div>
        <div className="flex items-start gap-3">
          <Checkbox
            id="o-wa"
            checked={marketingWhatsapp}
            onCheckedChange={(v) => setMarketingWhatsapp(v === true)}
          />
          <Label htmlFor="o-wa" className="text-sm font-normal leading-snug">
            {t("join.onboarding.marketingWhatsapp")}
          </Label>
        </div>
      </div>

      <p className="rounded-2xl border border-border bg-muted/40 p-3 text-sm">
        {t("join.onboarding.publicRecord")}
      </p>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" disabled={busy} className="h-11 w-full">
        {busy ? t("join.onboarding.submitting") : t("join.onboarding.submit")}
      </Button>
    </form>
  );
}
