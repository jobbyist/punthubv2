/**
 * Lightweight analytics helper.
 * Pushes events to any installed analytics layer (GA4 / GTM), stores them first-party in Supabase
 * (campaign_events, with the ad's UTM tags) for the admin Campaigns tab, and logs in dev.
 * Nothing is sent or queued until the visitor has said yes to the Analytics purpose (POPIA).
 * Synthetic QA is excluded independently of consent as a second, explicit guardrail.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { currentUtm } from "@/lib/campaign";
import { hasConsent, readConsent } from "@/lib/consent";

type AnalyticsPayload = Record<string, string | number | boolean | undefined>;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

function isSyntheticQaBrowser(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie.split(";").some((part) => part.trim() === "puntr_synthetic_qa=1");
}

type TrackOptions = { pfie?: boolean };

export function trackEvent(
  event: string,
  payload: AnalyticsPayload = {},
  options: TrackOptions = {},
) {
  if (typeof window === "undefined" || isSyntheticQaBrowser()) return;

  // PFIE learning is a separate, explicit purpose and can be enabled independently of analytics.
  if (options.pfie !== false && hasConsent("pfie_learning")) {
    void import("@/lib/pfie-learning.functions")
      .then(({ recordPfieActivity }) =>
        recordPfieActivity({
          data: {
            event,
            payload,
            ...(typeof payload["fixture_id"] === "string"
              ? { fixtureId: payload["fixture_id"] }
              : {}),
          },
        }),
      )
      .catch(() => {
        /* optional learning telemetry must never affect product UX */
      });
  }
  if (!hasConsent("analytics")) return;

  const data = { event, ...payload, timestamp: new Date().toISOString() };

  try {
    window.sessionStorage.setItem(`puntr:analytics:event:${event}`, data.timestamp);
  } catch {
    /* storage may be unavailable; analytics delivery must remain unaffected */
  }

  try {
    window.dataLayer = window.dataLayer ?? [];
    window.dataLayer.push(data);
    window.gtag?.("event", event, payload);
  } catch {
    /* analytics must never break the UI */
  }

  void storeEvent(event, payload);

  if (import.meta.env.DEV) console.info("[analytics]", event, payload);
}

/** Stable per-tab session identifier. It is pseudonymous and never contains account details. */
function getAnalyticsSessionId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const key = "puntr:analytics:session";
    const existing = window.sessionStorage.getItem(key);
    if (existing) return existing;
    const id =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
    window.sessionStorage.setItem(key, id);
    return id;
  } catch {
    return null;
  }
}

/** First-party application analytics. The server derives user_id from auth.uid() and sanitises properties. */
async function storeEvent(event: string, payload: AnalyticsPayload) {
  if (isSyntheticQaBrowser()) return;
  const visitor = readConsent()?.id;
  if (!visitor) return;
  const utm = currentUtm();
  try {
    const { supabase } = await import("@/integrations/supabase/client");
    const analyticsSessionId = getAnalyticsSessionId();
    const analyticsRoute = typeof location !== "undefined" ? location.pathname : null;

    const onboardingEvents = new Set([
      "onboarding_experiment_assigned",
      "kickoff_quest_completed",
      "pwa_prompt_triggered",
      "pwa_prompt_action",
      "first_pick_locked",
      "retention_ping",
    ]);
    if (onboardingEvents.has(event)) {
      // Campaign reporting is authenticated-only; anonymous visitors remain in consented GA4.
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (session?.user) {
        // One row per event: signed-in onboarding events go to the campaign writer only.
        // The RPC independently allow-lists event properties before persisting them.
        const campaignDb = supabase as unknown as SupabaseClient;
        await campaignDb.rpc("log_campaign_event_v2", {
          p_event: event,
          p_visitor: visitor,
          p_utm_source: utm.utm_source ?? null,
          p_utm_medium: utm.utm_medium ?? null,
          p_utm_campaign: utm.utm_campaign ?? null,
          p_utm_content: utm.utm_content ?? null,
          p_utm_term: utm.utm_term ?? null,
          p_path: typeof location !== "undefined" ? location.pathname : null,
          p_detail: typeof payload["variant"] === "string" ? payload["variant"] : null,
          p_properties: payload as unknown as import("@/integrations/supabase/types").Json,
        });
        return;
      }
    }

    await supabase.rpc("log_application_event", {
      p_event: event,
      p_visitor: visitor,
      ...(analyticsSessionId ? { p_session_id: analyticsSessionId } : {}),
      ...(analyticsRoute ? { p_route: analyticsRoute } : {}),
      p_properties: payload as unknown as import("@/integrations/supabase/types").Json,
      ...(utm.utm_source ? { p_utm_source: utm.utm_source } : {}),
      ...(utm.utm_medium ? { p_utm_medium: utm.utm_medium } : {}),
      ...(utm.utm_campaign ? { p_utm_campaign: utm.utm_campaign } : {}),
      ...(utm.utm_content ? { p_utm_content: utm.utm_content } : {}),
      ...(utm.utm_term ? { p_utm_term: utm.utm_term } : {}),
    });
  } catch {
    /* analytics must never affect product UX */
  }
}

export const analytics = {
  pageViewed: (route: string) => trackEvent("page_viewed", { screen: route }, { pfie: false }),
  sessionStarted: () => trackEvent("session_started", {}, { pfie: false }),
  duelCreated: () => trackEvent("duel_created"),
  duelAccepted: () => trackEvent("duel_accepted"),
  slipCreated: (source: string) => trackEvent("slip_created", { source }),
  slipPublished: (count: number) => trackEvent("slip_published", { count }),
  rewardRedeemed: (category: string) => trackEvent("reward_redeemed", { category }),
  walletTopupStarted: (method: string) => trackEvent("wallet_topup_started", { method }),
  walletTopupCompleted: (method: string) => trackEvent("wallet_topup_completed", { method }),
  walletTopupFailed: (code: string) => trackEvent("wallet_topup_failed", { error_code: code }),
  referralInviteCreated: (source: string) => trackEvent("referral_invite_created", { source }),
  forumPostCreated: (category: string) => trackEvent("forum_post_created", { category }),
  feedbackSubmitted: (kind: string) => trackEvent("feedback_submitted", { category: kind }),
  searchPerformed: (surface: string) => trackEvent("search_performed", { surface }),
  profileUpdated: () => trackEvent("profile_updated"),
  paymentInitiated: (itemType: string, method: string) =>
    trackEvent("payment_initiated", { item_type: itemType, method }),
  walletTransferCompleted: () => trackEvent("wallet_transfer_completed"),
  subscriptionCheckoutStarted: () =>
    trackEvent("subscription_checkout_started", { method: "payfast" }),
  subscriptionCancelled: () => trackEvent("subscription_cancelled"),
  paymentCompleted: (method: string) => trackEvent("payment_completed", { method }),
  paymentFailed: (code: string) => trackEvent("payment_failed", { error_code: code }),
  planSelected: (plan: string, source: string) =>
    trackEvent("pricing_plan_selected", { plan, source }),
  earlyAccessOpened: (plan?: string) =>
    trackEvent("early_access_modal_opened", { plan: plan ?? "unspecified" }),
  earlyAccessSubmitted: (plan: string) => trackEvent("early_access_submitted", { plan }),
  earlyAccessFailed: (plan: string, reason: string) =>
    trackEvent("early_access_failed", { plan, reason }),
  joinStarted: () => trackEvent("join_started"),
  pickPosted: (market: string, sport: string) => trackEvent("pick_posted", { market, sport }),
  userActivated: () => trackEvent("user_activated"),
  referralLinkCopied: () => trackEvent("referral_link_copied"),
  shareClicked: (what: "pick" | "invite" | "profile") => trackEvent("share_clicked", { what }),
  otpVerified: () => trackEvent("otp_verified"),
  profileCreated: () => trackEvent("profile_created"),
  newsroomViewed: () => trackEvent("newsroom_viewed"),
  newsroomArticleViewed: (slug: string) => trackEvent("newsroom_article_viewed", { slug }),
  newsroomCategorySelected: (category: string) =>
    trackEvent("newsroom_category_selected", { category }),
  newsroomArticleShared: (slug: string, channel: string) =>
    trackEvent("newsroom_article_shared", { slug, channel }),
  notificationDropdownOpened: () => trackEvent("notification_dropdown_opened"),
  notificationClicked: () => trackEvent("notification_clicked"),
  notificationMarkedRead: () => trackEvent("notification_marked_read"),
  notificationsMarkedAllRead: () => trackEvent("notifications_marked_all_read"),
  aboutPageViewed: () => trackEvent("about_page_viewed"),
  aboutFoundingCtaClicked: () => trackEvent("about_founding_cta_clicked"),
  aboutNewsroomClicked: () => trackEvent("about_newsroom_clicked"),
  surveySubmitted: (draw: boolean) => trackEvent("survey_submitted", { draw }),
  landingViewed: (page: string) => trackEvent("landing_viewed", { source: page }),
  foundingCtaClicked: (position: string) => trackEvent("founding_cta_clicked", { position }),
  signupCompleted: (founding: boolean) =>
    trackEvent("signup_completed", { what: founding ? "founding" : "member" }),
};
