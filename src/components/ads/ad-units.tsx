import { useOnboardingQuiet } from "@/hooks/use-onboarding-quiet";
import { Link, useRouterState } from "@tanstack/react-router";
import { ArrowUpRight, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { AdChip } from "@/components/ads/ad-chip";
import { recordAdEvent, useAds } from "@/components/ads/ads-provider";
import { OffshoreNote } from "@/components/ads/offshore-note";
import { RgNotice } from "@/components/rg-notice";
import { useConsentBannerPending } from "@/hooks/use-overlay-slot";
import {
  APPROVED_ONLY_SPOTS,
  OVERLAY_SECONDS,
  bookmakerAdsAllowedOn,
  overlayDue,
  parseOverlayState,
  partnerColour,
  pickAdUnit,
  pickOverlayUnit,
  slotRoll,
  type AdFormat,
  type AdUnit,
} from "@/lib/ads";
import { trackEvent } from "@/lib/analytics";

const OVERLAY_KEY = "puntr:ads:overlay";
/** One count per page view: effects can run twice for the same path (dev StrictMode, hydration). */
let lastCounted = { path: "", at: 0 };

/** "Go ad-free with Puntr Pro" link shown on every unit. */
export function AdFreeLink({ className = "" }: { className?: string }) {
  const { t } = useTranslation("affiliate");
  return (
    <Link
      to="/pricing"
      className={`inline-block py-1 text-xs font-semibold text-muted-foreground underline underline-offset-2 hover:text-primary ${className}`}
    >
      {t("ads.goAdFree")}
    </Link>
  );
}

function useImpression(unit: AdUnit | null, placement: string) {
  const ref = useRef<HTMLDivElement | null>(null);
  const seen = useRef<string | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!unit || !el || seen.current === unit.partnerId + placement) return;
    if (typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting && e.intersectionRatio >= 0.5)) {
          seen.current = unit.partnerId + placement;
          recordAdEvent(unit.partnerId, unit.creativeId, placement, "impression");
          io.disconnect();
        }
      },
      { threshold: 0.5 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [unit, placement]);
  return ref;
}

function onAdClick(unit: AdUnit, placement: string) {
  recordAdEvent(unit.partnerId, unit.creativeId, placement, "click");
  trackEvent("affiliate_partner_click", {
    partner_id: unit.partnerId,
    partner_name: unit.partnerName,
    placement,
    creative: unit.creativeId ?? "default",
  });
}

/**
 * The bookmaker's own colour with its logo on a white plate. Artwork the bookmaker supplied is shown whole and
 * unaltered instead: never cropped, recoloured or written over.
 */
function Brand({ unit, className = "", chip = true }: BrandProps) {
  const { logoFor } = useAds();
  const logo = logoFor(unit.partnerName, unit.partnerSlug);
  return (
    <div
      className={`relative grid place-items-center overflow-hidden ${className}`}
      style={{ backgroundColor: partnerColour(unit.partnerSlug) }}
    >
      {unit.imageUrl ? (
        <img
          src={unit.imageUrl}
          alt={unit.partnerName}
          loading="lazy"
          className="max-h-full max-w-full object-contain"
        />
      ) : (
        <span className="grid h-24 w-44 place-items-center rounded-2xl bg-white p-4">
          {logo ? (
            <img
              src={logo}
              alt={unit.partnerName}
              loading="lazy"
              className="max-h-16 max-w-full object-contain"
            />
          ) : (
            <span className="font-display text-xl font-extrabold text-ink">{unit.partnerName}</span>
          )}
        </span>
      )}
      {chip && !unit.imageUrl && (
        <span className="absolute left-4 top-4">
          <AdChip onColour />
        </span>
      )}
    </div>
  );
}

type BrandProps = { unit: AdUnit; className?: string; chip?: boolean };

/** 18+, terms, helpline, the licence note where one applies, and the way to browse without ads. */
function SmallPrint({ unit }: { unit: AdUnit }) {
  // The line below already says 18+ and terms; only a bookmaker's own extra terms need a line of their own.
  const extra = unit.termsLine && !/^18\+( only)?\.? T&Cs apply\.?$/i.test(unit.termsLine);
  return (
    <div className="mt-3">
      {extra && <p className="text-xs leading-relaxed text-muted-foreground">{unit.termsLine}</p>}
      <RgNotice variant="ad" />
      <OffshoreNote slug={unit.partnerSlug} className="mt-0.5" />
      <AdFreeLink />
    </div>
  );
}

const CTA =
  "group inline-flex min-h-12 items-center justify-center gap-1.5 rounded-2xl bg-primary px-5 text-center text-[15px] font-bold text-primary-foreground transition-colors hover:bg-primary/90";

/** Compact one-tap 18+ confirmation shown in a slot before any partner link is revealed. */
function AgeGateSlot({ compact }: { compact?: boolean }) {
  const { t } = useTranslation("affiliate");
  const { confirmAge } = useAds();
  return (
    <div
      className={`card-surface flex flex-wrap items-center justify-between gap-3 ${compact ? "p-3" : "p-4"}`}
    >
      <div className="flex min-w-0 items-center gap-2">
        <AdChip />
        <p className="text-sm font-medium text-muted-foreground">{t("ads.agePrompt")}</p>
      </div>
      <button
        type="button"
        onClick={confirmAge}
        className="min-h-11 rounded-2xl bg-primary px-4 text-sm font-bold text-primary-foreground transition-colors hover:bg-primary/90"
      >
        {t("placement.confirm")}
      </button>
    </div>
  );
}

/**
 * An ad slot. Renders nothing for Puntr Pro members, members on a break, or when no partner is live.
 * `placement` is a short kebab-case id (newsroom-feed, teams-grid, ...) used for rotation and reporting.
 */
export function AdSlot({
  placement,
  format = "card",
  seed = 0,
  className = "",
  listItem = false,
  fill = true,
}: {
  /** A card fills its grid cell. Off where the column around it is taller than the card. */
  fill?: boolean;
  /** Wrap in <li> so a grid keeps no empty cell when the slot renders nothing. */
  listItem?: boolean;
  placement: string;
  format?: Exclude<AdFormat, "overlay">;
  /** Distinguishes several slots of the same placement on one page so they rotate partners. */
  seed?: number;
  className?: string;
}) {
  const { t } = useTranslation("affiliate");
  const ads = useAds();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const found =
    ads.eligible && bookmakerAdsAllowedOn(path)
      ? pickAdUnit(ads, placement, format, slotRoll(placement, seed))
      : null;
  const unit = ads.ageConfirmed ? found : null;
  const ref = useImpression(unit, placement);
  const wrap = (node: ReactNode) => (listItem ? <li className="col-span-full">{node}</li> : node);

  if (!found) return null;
  if (!unit) {
    // A new spot stays empty until 18+ is confirmed; the slots that already asked still do.
    return format === "text_link" || APPROVED_ONLY_SPOTS.has(placement)
      ? null
      : wrap(
          <div className={className}>
            <AgeGateSlot compact={format === "card"} />
          </div>,
        );
  }

  const cta = unit.ctaLabel ?? t("ads.defaultCta", { name: unit.partnerName });
  const body = unit.body ?? t("ads.defaultBody", { name: unit.partnerName });
  const linkProps = {
    href: unit.href,
    target: "_blank",
    rel: "sponsored nofollow noopener noreferrer",
    onClick: () => onAdClick(unit, placement),
  } as const;

  if (format === "text_link") {
    return wrap(
      <div ref={ref} className={`flex flex-wrap items-center gap-2 text-sm ${className}`}>
        <AdChip />
        <a
          {...linkProps}
          className="font-semibold text-foreground underline underline-offset-2 hover:text-primary"
        >
          {cta}
        </a>
        <RgNotice variant="ad" />
        <OffshoreNote slug={unit.partnerSlug} className="w-full" />
      </div>,
    );
  }

  const button = (
    <a {...linkProps} className={CTA}>
      {cta}
      <ArrowUpRight
        className="size-[1.125rem] shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
        aria-hidden="true"
      />
    </a>
  );

  if (format === "banner") {
    return wrap(
      <aside
        ref={ref}
        aria-label={t("ads.aria", { name: unit.partnerName })}
        className={`overflow-hidden rounded-[1.375rem] bg-card ${className}`}
      >
        {/* The bookmaker's own banner, whole and unaltered. Too small to read on a phone, so that gets the logo and words. */}
        {unit.imageUrl && (
          <div className="hidden p-5 md:block">
            <div className="mx-auto w-fit max-w-full">
              <div className="mb-3">
                <AdChip />
              </div>
              <a {...linkProps} className="block">
                <img
                  src={unit.imageUrl}
                  alt={`${unit.partnerName}: ${unit.headline}. ${cta}`}
                  loading="lazy"
                  className="max-h-64 w-auto max-w-full"
                />
              </a>
              <SmallPrint unit={unit} />
            </div>
          </div>
        )}
        <div className={unit.imageUrl ? "md:hidden" : "sm:grid sm:grid-cols-[15rem_minmax(0,1fr)]"}>
          <Brand unit={{ ...unit, imageUrl: null }} className="h-36 sm:h-full sm:min-h-44" />
          <div className="p-5 sm:p-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between lg:gap-6">
              <div className="min-w-0">
                <p className="font-display text-xl font-extrabold leading-tight text-balance sm:text-2xl">
                  {unit.headline}
                </p>
                <p className="mt-2 text-sm text-muted-foreground sm:text-[15px]">{body}</p>
              </div>
              <div className="grid shrink-0">{button}</div>
            </div>
            <SmallPrint unit={unit} />
          </div>
        </div>
      </aside>,
    );
  }

  // card: sits inside grids, feeds and the side column.
  return wrap(
    <aside
      ref={ref}
      aria-label={t("ads.aria", { name: unit.partnerName })}
      className={`flex ${fill ? "h-full" : ""} flex-col overflow-hidden rounded-[1.375rem] bg-card ${className}`}
    >
      <Brand unit={unit} className="h-36 shrink-0" />
      <div className="flex flex-1 flex-col p-5">
        {unit.imageUrl && (
          <div className="mb-2">
            <AdChip />
          </div>
        )}
        <p className="font-display text-xl font-extrabold leading-tight text-balance">
          {unit.headline}
        </p>
        <p className="mb-4 mt-2 flex-1 text-sm text-muted-foreground">{body}</p>
        {button}
        <SmallPrint unit={unit} />
      </div>
    </aside>,
  );
}

/**
 * Interstitial between page loads: frequency capped (lib/ads.ts), waits for the cookie banner, never on
 * sign-up, payment, legal or help pages, closes itself after OVERLAY_SECONDS and can be closed at once.
 */
export function AdOverlay() {
  const { t } = useTranslation("affiliate");
  const onboarding = useOnboardingQuiet();
  const ads = useAds();
  const consentPending = useConsentBannerPending();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [unit, setUnit] = useState<AdUnit | null>(null);
  const [left, setLeft] = useState(OVERLAY_SECONDS);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const live = useRef({ ads, consentPending: consentPending || onboarding });
  live.current = { ads, consentPending: consentPending || onboarding };

  // Count page views and decide, per view, whether an interstitial is due.
  useEffect(() => {
    const now = Date.now();
    const repeat = lastCounted.path === path && now - lastCounted.at < 2000;
    lastCounted = { path, at: now };
    let state;
    try {
      state = parseOverlayState(window.sessionStorage.getItem(OVERLAY_KEY));
      if (!repeat) {
        state = { ...state, views: state.views + 1 };
        window.sessionStorage.setItem(OVERLAY_KEY, JSON.stringify(state));
      }
    } catch {
      return; // No session storage: no frequency cap, so no interstitial.
    }
    if (!bookmakerAdsAllowedOn(path) || !overlayDue(state, now)) return;
    const due = state;
    // Wait briefly for the page and the ad inventory to settle, then give up for this view.
    let tries = 0;
    let timer = 0;
    const attempt = () => {
      const { ads: a, consentPending: pending } = live.current;
      // Never over the cookie banner, the tour, or a sheet the member is using, such as sign in or a pick.
      const busy =
        pending ||
        document.documentElement.hasAttribute("data-tour-open") ||
        document.querySelector('[role="dialog"], [role="alertdialog"]') !== null;
      if (!a.ready || busy) {
        if (++tries < 8) timer = window.setTimeout(attempt, 500);
        return;
      }
      if (!a.eligible || !a.ageConfirmed) return;
      const start = due.shown === 0 ? Math.random() : due.start;
      const picked = pickOverlayUnit(a, start, due.shown);
      if (!picked) return;
      try {
        window.sessionStorage.setItem(
          OVERLAY_KEY,
          JSON.stringify({
            ...due,
            shown: due.shown + 1,
            lastShownAt: Date.now(),
            lastShownView: due.views,
            start,
          }),
        );
      } catch {
        return;
      }
      setLeft(OVERLAY_SECONDS);
      setUnit(picked);
      recordAdEvent(picked.partnerId, picked.creativeId, "interstitial", "impression");
    };
    timer = window.setTimeout(attempt, 900);
    return () => window.clearTimeout(timer);
  }, [path]);

  // Countdown, Escape to close, focus the close button.
  useEffect(() => {
    if (!unit) return;
    closeRef.current?.focus();
    const tick = window.setInterval(() => setLeft((s) => s - 1), 1000);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && dismiss(true);
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearInterval(tick);
      window.removeEventListener("keydown", onKey);
    };
  }, [unit]);

  useEffect(() => {
    if (unit && left <= 0) setUnit(null);
  }, [left, unit]);

  // Leaving the page closes it too.
  useEffect(() => {
    setUnit(null);
  }, [path]);

  function dismiss(manual: boolean) {
    if (unit && manual) recordAdEvent(unit.partnerId, unit.creativeId, "interstitial", "dismiss");
    setUnit(null);
  }

  if (!unit || ads.adFree) return null;

  const cta = unit.ctaLabel ?? t("ads.defaultCta", { name: unit.partnerName });
  const body = unit.body ?? t("ads.defaultBody", { name: unit.partnerName });

  // A bottom sheet on a phone, a centred panel from tablet size up.
  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-4"
      role="presentation"
    >
      <button
        type="button"
        aria-label={t("ads.close")}
        tabIndex={-1}
        onClick={() => dismiss(true)}
        className="absolute inset-0 bg-ink/65 motion-safe:animate-in motion-safe:fade-in-0"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("ads.overlayAria", { name: unit.partnerName })}
        className="relative max-h-[92dvh] w-full overflow-y-auto rounded-t-[1.75rem] bg-card pb-[env(safe-area-inset-bottom)] shadow-2xl motion-safe:animate-in motion-safe:slide-in-from-bottom-8 sm:max-w-md sm:rounded-[1.75rem] sm:motion-safe:zoom-in-95"
      >
        <div className="flex items-center justify-between gap-2 py-3 pl-5 pr-3">
          <AdChip />
          <div className="flex items-center gap-3">
            <span className="text-[13px] text-muted-foreground tnum" aria-live="off">
              {t("ads.closesIn", { count: Math.max(0, left) })}
            </span>
            <button
              ref={closeRef}
              type="button"
              onClick={() => dismiss(true)}
              aria-label={t("ads.close")}
              className="grid size-11 place-items-center rounded-full bg-muted text-foreground transition-colors hover:bg-border"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>
        </div>
        <div className="h-1 bg-muted" aria-hidden="true">
          <span
            className="block h-full origin-left rounded-r-full bg-primary transition-transform duration-1000 ease-linear"
            style={{ transform: `scaleX(${Math.max(0, left) / OVERLAY_SECONDS})` }}
          />
        </div>
        <Brand unit={unit} chip={false} className="h-44" />
        <div className="px-6 pb-5 pt-6 text-center">
          <p className="font-display text-[1.625rem] font-extrabold leading-tight text-balance">
            {unit.headline}
          </p>
          <p className="mb-5 mt-2.5 text-[15px] text-muted-foreground">{body}</p>
          <a
            href={unit.href}
            target="_blank"
            rel="sponsored nofollow noopener noreferrer"
            onClick={() => {
              onAdClick(unit, "interstitial");
              setUnit(null);
            }}
            className={`${CTA} w-full`}
          >
            {cta}
            <ArrowUpRight className="size-[1.125rem] shrink-0" aria-hidden="true" />
          </a>
          <button
            type="button"
            onClick={() => dismiss(true)}
            className="mt-1 min-h-11 w-full text-sm font-semibold text-foreground hover:text-primary"
          >
            {t("ads.continue")}
          </button>
          <SmallPrint unit={unit} />
        </div>
      </div>
    </div>
  );
}
