import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { FestiveLeaguePopup } from "@/components/growth/festive-league-popup";
import { PopupGate } from "@/components/growth/popup-gate";
import { NpiPopup } from "@/components/growth/npi-popup";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { type ReactNode, useEffect } from "react";

import appCss from "../styles.css?url";
import { SessionProvider } from "@/components/session";
import { captureAmbassadorClick, claimAmbassadorClick } from "@/lib/ambassadors/capture";
import { TopUpDrawer } from "@/components/growth/top-up-drawer";
import { UserContextProvider } from "@/components/user-context";
import { AdOverlay } from "@/components/ads/ad-units";
import { AdsProvider } from "@/components/ads/ads-provider";
import { ContextAwareTopStrip } from "@/components/layout/context-aware-top-strip";
import { SiteHeader } from "@/components/layout/site-header";
import { AdminNotch } from "@/components/admin-notch";
import { SecurityPrompt } from "@/components/security-prompt";
import { MfaGate } from "@/components/mfa-gate";
import { SiteFooter } from "@/components/layout/site-footer";
import { MobileNav } from "@/components/layout/mobile-nav";
import { ExitPromos } from "@/components/growth/exit-promos";
import { PuntAI } from "@/components/punt-ai";
import { WhatsNewPopup } from "@/components/whats-new-popup";
import { SHOW_PUNT_AI_CHAT } from "@/lib/flags";
import { ConsentBanner } from "@/components/consent-banner";
import { CONSENT_CHANGED_EVENT } from "@/lib/consent";
import { captureTouch } from "@/lib/signup-attribution";
import { captureUtm } from "@/lib/campaign";
import { analytics } from "@/lib/analytics";
import { Toaster } from "@/components/ui/sonner";
import { Preloader } from "@/components/motion/preloader";
import { PwaExperience } from "@/components/pwa-experience";
import { PushNotificationPrompt } from "@/components/push-notification-prompt";
import { ProductTour } from "@/components/onboarding/product-tour";
import { RouteProgress } from "@/components/motion/route-progress";
import { RoutePrefetcher } from "@/components/motion/route-prefetcher";
import { THEME_BOOT_SCRIPT } from "@/lib/theme";
import { ASSET_RECOVERY_SCRIPT } from "@/lib/missing-assets";
import { LocaleProvider } from "@/lib/i18n/provider";
import { detectLocale, detectLocaleOnClient } from "@/lib/i18n/locale";
import { DEFAULT_LOCALE, type LocaleCode } from "@/locales/config";
import { useTranslation } from "react-i18next";
import { headT } from "@/lib/i18n/head";
import { APPLE_SPLASH_LINKS } from "@/lib/pwa-splash";

function NotFoundComponent() {
  const { t } = useTranslation("errors");
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">{t("notFound.title")}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{t("notFound.body")}</p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {t("notFound.home")}
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: unknown; reset: () => void }) {
  console.error(error);
  const { t } = useTranslation("errors");
  const router = useRouter();
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          {t("generic.title")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">{t("generic.body")}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {t("generic.retry")}
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            {t("notFound.home")}
          </a>
        </div>
      </div>
    </div>
  );
}

let clientLocale: LocaleCode | undefined;

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  // Profile language, then cookie, then Accept-Language. The profile layer arrives with accounts (P6).
  beforeLoad: async (): Promise<{ locale: LocaleCode }> => {
    if (typeof document !== "undefined") {
      clientLocale ??= detectLocaleOnClient();
      return { locale: clientLocale };
    }
    return { locale: await detectLocale() };
  },
  head: ({ match }) => {
    const t = headT(match.context.locale, "common");
    return {
      meta: [
        { charSet: "utf-8" },
        {
          name: "viewport",
          content:
            "width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover, interactive-widget=resizes-content",
        },
        { title: t("meta.title") },
        { name: "description", content: t("meta.description") },
        { name: "author", content: "Puntr" },
        {
          name: "robots",
          content: "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1",
        },
        { name: "googlebot", content: "index, follow" },
        { name: "geo.region", content: "ZA" },
        { name: "geo.placename", content: "South Africa" },
        { name: "language", content: match.context.locale },
        { name: "theme-color", content: "#FFFFFF", media: "(prefers-color-scheme: light)" },
        { name: "theme-color", content: "#0D0D0D", media: "(prefers-color-scheme: dark)" },
        { name: "mobile-web-app-capable", content: "yes" },
        { name: "apple-mobile-web-app-capable", content: "yes" },
        { name: "apple-mobile-web-app-status-bar-style", content: "default" },
        { name: "apple-mobile-web-app-title", content: "Puntr" },
        { property: "og:title", content: t("meta.title") },
        { property: "og:description", content: t("meta.ogDescription") },
        { property: "og:type", content: "website" },
        { property: "og:url", content: "https://puntr.co.za" },
        { property: "og:site_name", content: "Puntr" },
        {
          property: "og:locale",
          content:
            match.context.locale === "en-ZA" ? "en_ZA" : match.context.locale.replace("-", "_"),
        },
        { property: "og:image", content: "https://puntr.co.za/og/puntr.png" },
        { property: "og:image:width", content: "1200" },
        { property: "og:image:height", content: "630" },
        { property: "og:image:alt", content: t("meta.ogImageAlt") },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:site", content: "@puntr_za" },
        { name: "twitter:creator", content: "@puntr_za" },
        { name: "twitter:title", content: t("meta.title") },
        { name: "twitter:description", content: t("meta.ogDescription") },
        { name: "twitter:image", content: "https://puntr.co.za/og/puntr.png" },
      ],
      links: [
        { rel: "manifest", href: "/manifest.webmanifest" },
        {
          rel: "icon",
          type: "image/png",
          sizes: "32x32",
          href: "/brand/favicon-32.png",
        },
        {
          rel: "apple-touch-icon",
          sizes: "180x180",
          href: "/brand/apple-touch-icon.png",
        },
        ...APPLE_SPLASH_LINKS,
        {
          rel: "stylesheet",
          href: appCss,
        },
        { rel: "preconnect", href: "https://fonts.googleapis.com" },
        { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
        {
          rel: "stylesheet",
          href: "https://fonts.googleapis.com/css2?family=Montserrat:wght@600;700;800;900&family=Inter:wght@400;500;600;700&display=swap",
        },
        { rel: "sitemap", type: "application/xml", href: "https://puntr.co.za/sitemap.xml" },
      ],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@graph": [
              {
                "@type": "WebSite",
                "@id": "https://puntr.co.za/#website",
                name: "Puntr",
                alternateName: ["Puntr SA", "Puntr South Africa"],
                url: "https://puntr.co.za/",
                inLanguage: match.context.locale,
                description: t("meta.orgDescription"),
                publisher: { "@id": "https://puntr.co.za/#organization" },
                potentialAction: {
                  "@type": "SearchAction",
                  target: "https://puntr.co.za/discover?q={search_term_string}",
                  "query-input": "required name=search_term_string",
                },
              },
              {
                "@type": "Organization",
                "@id": "https://puntr.co.za/#organization",
                name: "Puntr",
                legalName: "Puntr",
                url: "https://puntr.co.za/",
                logo: {
                  "@type": "ImageObject",
                  url: "https://puntr.co.za/puntrlogo.png",
                },
                sameAs: [
                  "https://x.com/puntr_za",
                  "https://facebook.com/puntrza",
                  "https://www.instagram.com/puntr_za",
                  "https://youtube.com/@puntrza",
                ],
                contactPoint: [
                  {
                    "@type": "ContactPoint",
                    contactType: "customer support",
                    telephone: "+27128806560",
                    email: "support@puntr.co.za",
                    areaServed: "ZA",
                    availableLanguage: ["en", "en-ZA"],
                  },
                  {
                    "@type": "ContactPoint",
                    contactType: "responsible gambling helpline",
                    telephone: "0800-006-008",
                    areaServed: "ZA",
                    availableLanguage: ["en"],
                  },
                ],
                areaServed: {
                  "@type": "Country",
                  name: "South Africa",
                },
              },
              {
                "@type": "WebApplication",
                name: "Puntr",
                url: "https://puntr.co.za/",
                applicationCategory: "SportsApplication",
                operatingSystem: "Web",
                offers: {
                  "@type": "Offer",
                  price: "0",
                  priceCurrency: "ZAR",
                  description: "Free to join",
                },
              },
            ],
          }),
        },
      ],
    };
  },
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  const locale = Route.useRouteContext({ select: (c) => c.locale }) ?? DEFAULT_LOCALE;
  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        {/* Repairs a browser that kept a bad copy of a stylesheet or script. */}
        <script dangerouslySetInnerHTML={{ __html: ASSET_RECOVERY_SCRIPT }} />
        {/* Theme and preloader state before first paint (no flash of the wrong theme). */}
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
        <HeadContent />
      </head>
      <body>
        {/* The provider sits in the shell so the 404 and error screens are translated too. */}
        <LocaleProvider initial={locale}>{children}</LocaleProvider>
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  // Remember which ad link brought this visit (UTM tags only; nothing is sent without Analytics consent).
  useEffect(() => {
    captureUtm();
    captureTouch();
    void captureAmbassadorClick().then(claimAmbassadorClick);
  }, []);
  useEffect(() => {
    // Keep internal admin/developer navigation out of product analytics.
    if (pathname.startsWith("/admin") || pathname.startsWith("/dev")) return;
    analytics.pageViewed(pathname);
    try {
      const key = "puntr:analytics:session-started";
      if (!window.sessionStorage.getItem(key)) {
        window.sessionStorage.setItem(key, "1");
        analytics.sessionStarted();
      }
    } catch {
      analytics.sessionStarted();
    }
  }, [pathname]);

  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <UserContextProvider>
          <AdsProvider>
            <Preloader />
            <PwaExperience />
            <PushNotificationPrompt />
            <ProductTour />
            <RouteProgress />
            <RoutePrefetcher />
            <MfaGate />
            <div className="puntr-app-frame flex min-h-dvh flex-col">
              <ContextAwareTopStrip />
              <SiteHeader />
              <SecurityPrompt />
              <div className="flex-1">
                {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
                <Outlet />
              </div>
              <SiteFooter />
            </div>
            <MobileNav />
            <AdminNotch />
            {SHOW_PUNT_AI_CHAT && <PuntAI />}
            <TopUpDrawer />
            <FestiveLeaguePopup />
            <PopupGate popupKey="npi">
              <NpiPopup />
            </PopupGate>
            <PopupGate popupKey="exit_promos">
              <ExitPromos />
            </PopupGate>
            <AdOverlay />
            <ConsentBanner />
            <Toaster />
            <PopupGate popupKey="whats_new">
              <WhatsNewPopup />
            </PopupGate>
          </AdsProvider>
        </UserContextProvider>
      </SessionProvider>
    </QueryClientProvider>
  );
}
