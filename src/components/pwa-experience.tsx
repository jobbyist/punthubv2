import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Apple, BellRing, Check, ChevronLeft, Download, LockKeyhole, Plus, Share2,
  Smartphone, Swords, X, Zap,
} from "lucide-react";

import { useConsentBannerPending, useOverlaySlot } from "@/hooks/use-overlay-slot";
import {
  Drawer, DrawerContent, DrawerDescription, DrawerFooter, DrawerHeader, DrawerTitle,
} from "@/components/ui/drawer";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

const DISMISS_KEY = "puntr-pwa-install-dismissed";
const HIDE_KEY = "puntr-pwa-install-hidden";
const DISMISS_DAYS = 7;

function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIosSafari() {
  const ua = window.navigator.userAgent;
  const ios =
    /iPad|iPhone|iPod/.test(ua) ||
    (window.navigator.platform === "MacIntel" && window.navigator.maxTouchPoints > 1);
  return ios && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
}

const FEATURES = [
  { icon: BellRing, title: "alertsTitle", body: "alertsBody" },
  { icon: Swords, title: "communityTitle", body: "communityBody" },
  { icon: LockKeyhole, title: "recordsTitle", body: "recordsBody" },
  { icon: Zap, title: "nativeTitle", body: "nativeBody" },
] as const;

export function PwaExperience() {
  const { t } = useTranslation("common");
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null);
  const [showPrompt, setShowPrompt] = useState(false);
  const [showNotch, setShowNotch] = useState(false);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [installHelp, setInstallHelp] = useState(false);
  const [ios, setIos] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [activeSlide, setActiveSlide] = useState(0);
  const activeSlideRef = useRef(0);
  activeSlideRef.current = activeSlide;
  const carouselRef = useRef<HTMLDivElement>(null);
  const installRef = useRef<InstallPromptEvent | null>(null);
  installRef.current = installEvent;
  const consentPending = useConsentBannerPending();
  const { bottom, blocked } = useOverlaySlot(showPrompt || showNotch);
  // Vaul itself locks body scrolling while open; ignore that self-lock, but still respect other overlays before opening.
  const quiet = consentPending || (blocked && !showPrompt);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    let reloaded = false;
    const hadController = !!navigator.serviceWorker.controller;
    const onControllerChange = () => {
      if (!hadController || reloaded) return;
      reloaded = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);
    let registration: ServiceWorkerRegistration | undefined;
    let disposed = false;
    const refreshWorker = async () => {
      try {
        registration = await navigator.serviceWorker.register("/sw.js", {
          scope: "/", updateViaCache: "none",
        });
        if (!disposed) await registration.update();
      } catch (error) {
        console.error("[Puntr PWA] Service worker update check failed", error);
      }
    };
    if (document.readyState === "complete") void refreshWorker();
    else window.addEventListener("load", refreshWorker, { once: true });
    const onFocus = () =>
      void registration?.update().catch((error) =>
        console.error("[Puntr PWA] Service worker focus update failed", error),
      );
    const onVisibility = () => {
      if (document.visibilityState === "visible") onFocus();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    const updateInterval = window.setInterval(() => {
      if (document.visibilityState === "visible") onFocus();
    }, 5 * 60 * 1000);
    return () => {
      disposed = true;
      window.clearInterval(updateInterval);
      window.removeEventListener("load", refreshWorker);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
      navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
    };
  }, []);

  useEffect(() => {
    const captureInstall = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as InstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", captureInstall);
    return () => window.removeEventListener("beforeinstallprompt", captureInstall);
  }, []);

  useEffect(() => {
    const requestInstall = () => {
      if (isStandalone()) return;
      setShowNotch(false);
      setShowPrompt(true);
      if (isIosSafari()) setShowIosGuide(true);
    };
    window.addEventListener("puntr:request-install", requestInstall);
    return () => window.removeEventListener("puntr:request-install", requestInstall);
  }, []);

  useEffect(() => {
    if (isStandalone()) return;
    const iosDevice = isIosSafari();
    setIos(iosDevice);
    let dismissedUntil = 0;
    let hiddenUntil = 0;
    try {
      dismissedUntil = Number(localStorage.getItem(DISMISS_KEY) || 0);
      hiddenUntil = Number(localStorage.getItem(HIDE_KEY) || 0);
    } catch {
      // Storage can be unavailable in private browsing.
    }
    if (hiddenUntil > Date.now()) return;
    if (dismissedUntil > Date.now()) {
      setShowNotch(true);
      return;
    }
    const onInstalled = () => {
      setShowPrompt(false);
      setShowNotch(false);
      setInstallEvent(null);
      try {
        localStorage.removeItem(DISMISS_KEY);
        localStorage.removeItem(HIDE_KEY);
      } catch {
        // Ignore unavailable storage.
      }
    };
    window.addEventListener("appinstalled", onInstalled);
    const timer = window.setTimeout(() => {
      if (iosDevice || installEvent) setShowPrompt(true);
    }, 6500);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, [installEvent]);

  const snooze = () => {
    try {
      localStorage.setItem(
        DISMISS_KEY,
        String(Date.now() + DISMISS_DAYS * 24 * 60 * 60 * 1000),
      );
    } catch {
      // Keep the notch available for this render.
    }
    setShowPrompt(false);
    setShowNotch(true);
    setShowIosGuide(false);
    setInstallHelp(false);
  };

  const dismissPermanently = () => {
    try {
      localStorage.removeItem(DISMISS_KEY);
      localStorage.setItem(HIDE_KEY, String(Date.now() + DISMISS_DAYS * 24 * 60 * 60 * 1000));
    } catch {
      // Keep it hidden for this render.
    }
    setShowPrompt(false);
    setShowNotch(false);
    setShowIosGuide(false);
  };

  const reopenPrompt = () => {
    setShowNotch(false);
    setShowPrompt(true);
    setShowIosGuide(isIosSafari());
    setInstallHelp(false);
  };

  const install = async () => {
    if (ios) {
      setShowIosGuide(true);
      setInstallHelp(false);
      return;
    }
    const deferred = installRef.current;
    if (!deferred || installing) {
      setInstallHelp(true);
      return;
    }
    installRef.current = null;
    setInstallEvent(null);
    setInstalling(true);
    let choice: { outcome: "accepted" | "dismissed" };
    try {
      await deferred.prompt();
      choice = await deferred.userChoice;
    } catch (error) {
      console.error("[Puntr PWA] Install prompt failed", error);
      setInstallHelp(true);
      return;
    } finally {
      setInstalling(false);
    }
    if (choice.outcome === "accepted") {
      setShowPrompt(false);
      setShowNotch(false);
      try {
        localStorage.removeItem(DISMISS_KEY);
        localStorage.removeItem(HIDE_KEY);
      } catch {
        // Ignore unavailable storage.
      }
    }
    setInstallEvent(null);
  };

  const onDrawerChange = (open: boolean) => {
    if (!open && showPrompt) snooze();
    else setShowPrompt(open);
  };

  useEffect(() => {
    if (!showPrompt || showIosGuide || quiet) return;
    const interval = window.setInterval(() => {
      const node = carouselRef.current;
      if (!node || node.children.length === 0) return;
      const next = (activeSlideRef.current + 1) % FEATURES.length;
      activeSlideRef.current = next;
      setActiveSlide(next);
      node.children[next]?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        block: "nearest",
        inline: "center",
      });
    }, 3500);
    return () => window.clearInterval(interval);
  }, [showPrompt, showIosGuide, quiet]);

  const onCarouselScroll = () => {
    const node = carouselRef.current;
    if (!node) return;
    const center = node.getBoundingClientRect().left + node.clientWidth / 2;
    const nextIndex = Array.from(node.children).reduce(
      (closest, child, index) => {
        const rect = (child as HTMLElement).getBoundingClientRect();
        const distance = Math.abs(rect.left + rect.width / 2 - center);
        return distance < closest.distance ? { index, distance } : closest;
      },
      { index: 0, distance: Number.POSITIVE_INFINITY },
    ).index;
    activeSlideRef.current = nextIndex;
    setActiveSlide(nextIndex);
  };

  if ((!showPrompt && !showNotch) || isStandalone()) return null;
  const notchVisible = showNotch && !showPrompt && !quiet;
  const promptVisible = showPrompt && !quiet;

  return (
    <>
      {notchVisible && (
        <button
          type="button"
          onClick={reopenPrompt}
          aria-label={t("pwa.notchLabel")}
          title={t("pwa.notchLabel")}
          className="group fixed left-0 top-[58%] z-[60] inline-flex -translate-y-1/2 items-center gap-2 rounded-r-lg border border-l-0 border-white/15 bg-[#101510]/95 py-2.5 pl-1.5 pr-2 text-xs font-extrabold text-white shadow-lg shadow-black/25 backdrop-blur transition-[transform,opacity,background-color] duration-300 hover:bg-[#17351f] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4ADE80] motion-reduce:transition-none lg:top-1/2 lg:px-3 lg:py-3"
        >
          <Download className="size-4 text-[#4ADE80]" aria-hidden="true" />
          <span className="hidden rotate-180 tracking-wide [writing-mode:vertical-rl] lg:inline">
            {t("pwa.notch")}
          </span>
        </button>
      )}

      <Drawer open={promptVisible} onOpenChange={onDrawerChange} shouldScaleBackground>
        <DrawerContent
          aria-label={t("pwa.promptLabel")}
          className="z-[110] mx-auto flex max-h-[88vh] w-full max-w-none flex-col overflow-hidden rounded-t-[28px] border border-white/10 bg-[#101116] p-0 text-white shadow-2xl shadow-black/50 [&>div:first-child]:hidden lg:inset-x-auto lg:bottom-6 lg:left-6 lg:mt-0 lg:w-[min(480px,calc(100vw-3rem))] lg:rounded-[28px]"
          style={{ paddingBottom: bottom }}
        >
          <div className="mx-auto mt-3 h-1.5 w-12 shrink-0 rounded-full bg-white/20" aria-hidden="true" />
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {showIosGuide ? (
              <div className="px-5 pb-2 pt-5 sm:px-7">
                <div className="flex items-center justify-between">
                  <button type="button" onClick={() => setShowIosGuide(false)} className="inline-flex items-center gap-1 text-sm font-semibold text-white/65 hover:text-white">
                    <ChevronLeft className="size-4" /> {t("pwa.drawer.iosBack")}
                  </button>
                  <button type="button" onClick={snooze} aria-label={t("action.close")} className="rounded-full p-2 text-white/55 hover:bg-white/10">
                    <X className="size-4" />
                  </button>
                </div>
                <div className="mt-5 flex items-center gap-3">
                  <img src="/brand/icon-192.png" alt="" width={48} height={48} className="size-12 rounded-xl" />
                  <div>
                    <p className="font-display text-base font-extrabold">puntr<span className="text-[#16A34A]">.</span></p>
                  </div>
                </div>
                <h2 className="mt-6 font-display text-xl font-extrabold">{t("pwa.drawer.iosTitle")}</h2>
                <p className="mt-2 text-sm leading-relaxed text-white/60">{t("pwa.drawer.iosIntro")}</p>
                <ol className="mt-6 space-y-3">
                  {([
                    { icon: Share2, key: "iosStep1" },
                    { icon: Plus, key: "iosStep2" },
                    { icon: Check, key: "iosStep3" },
                  ] as const).map(({ icon: Icon, key }, index) => (
                    <li key={key} className="flex items-center gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.035] p-3.5">
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#16A34A]/15 text-[#4ADE80]"><Icon className="size-5" /></span>
                      <span className="text-sm font-semibold">{index + 1}. {t(`pwa.drawer.${key}`)}</span>
                    </li>
                  ))}
                </ol>
              </div>
            ) : (
              <>
                <div className="mx-4 mt-3 overflow-hidden rounded-[22px] border border-white/10 bg-[radial-gradient(ellipse_at_12%_50%,rgba(22,163,74,.35),transparent_45%),radial-gradient(ellipse_at_88%_50%,rgba(22,163,74,.24),transparent_45%),linear-gradient(115deg,#1a1d24,#08090c_55%,#171923)] px-4 py-4 sm:mx-6">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[9px] font-extrabold tracking-[.2em] text-[#86efac]">{t("pwa.drawer.matchLabel")}</span>
                    <span className="rounded-full border border-white/15 bg-black/30 px-2 py-1 text-[9px] font-bold tracking-wider text-white/65">{t("pwa.drawer.matchStatus")}</span>
                  </div>
                  <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-center">
                    <div className="flex min-w-0 flex-col items-center gap-2">
                      <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-full border border-white/15 bg-white p-1 shadow-[0_0_28px_rgba(250,204,21,.18)]"><img src="https://a.espncdn.com/i/teamlogos/soccer/500/7081.png" alt={t("pwa.drawer.homeTeamAlt")} width={44} height={44} loading="lazy" decoding="async" className="size-full object-contain" /></span>
                      <span className="text-xs font-extrabold sm:text-sm">Kaizer Chiefs</span>
                    </div>
                    <div className="px-1">
                      <span className="block font-display text-xl font-black tracking-widest">VS</span>
                      <span className="mt-1 block text-[9px] font-bold tracking-wider text-white/45">{t("pwa.drawer.matchTime")}</span>
                    </div>
                    <div className="flex min-w-0 flex-col items-center gap-2">
                      <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-full border border-white/15 bg-white p-1 shadow-[0_0_28px_rgba(255,255,255,.18)]"><img src="https://s3-eu-west-1.amazonaws.com/inqaku-master/liveclublogos/4256_logo.png" alt={t("pwa.drawer.awayTeamAlt")} width={44} height={44} loading="lazy" decoding="async" className="size-full object-contain" /></span>
                      <span className="text-xs font-extrabold sm:text-sm">Orlando Pirates</span>
                    </div>
                  </div>
                </div>

                <DrawerHeader className="px-5 pb-0 pt-5 text-left sm:px-7">
                  <div className="mb-2 flex items-center gap-2">
                    <span className="rounded-full bg-[#16A34A]/15 px-2.5 py-1 text-[9px] font-extrabold tracking-[.14em] text-[#86efac]">{t("pwa.badge")}</span>
                  </div>
                  <DrawerTitle className="font-display text-[22px] font-extrabold leading-tight tracking-tight text-white sm:text-2xl">{t("pwa.drawer.title")}</DrawerTitle>
                  <DrawerDescription className="mt-2 max-w-xl text-sm leading-relaxed text-white/60">{t("pwa.drawer.subtitle")}</DrawerDescription>
                </DrawerHeader>

                <section className="mt-5" aria-label={t("pwa.drawer.featuresLabel")}>
                  <div
                    ref={carouselRef}
                    onScroll={onCarouselScroll}
                    className="flex snap-x snap-mandatory scroll-smooth gap-3 overflow-x-auto px-5 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:px-7"
                    aria-roledescription="carousel"
                  >
                    {FEATURES.map(({ icon: Icon, title, body }, index) => (
                      <article key={title} className="w-[86%] shrink-0 snap-center rounded-2xl border border-white/10 bg-[#1a1c24] p-4 shadow-[0_12px_35px_rgba(0,0,0,.2)] sm:w-[78%]">
                        <div className="flex items-center justify-between">
                          <span className="grid size-10 place-items-center rounded-xl bg-[#16A34A]/15 text-[#4ADE80]"><Icon className="size-5" /></span>
                          <span className="text-[10px] font-bold tabular-nums text-white/35">0{index + 1} / 04</span>
                        </div>
                        <h3 className="mt-4 font-display text-base font-extrabold">{t(`pwa.drawer.${title}`)}</h3>
                        <p className="mt-1.5 min-h-[3.25rem] text-sm leading-relaxed text-white/60">{t(`pwa.drawer.${body}`)}</p>
                      </article>
                    ))}
                  </div>
                  <div className="mt-2 flex items-center justify-center gap-1.5" aria-label={t("pwa.drawer.slideLabel", { current: activeSlide + 1, total: 4 })}>
                    {FEATURES.map((feature, index) => (
                      <button key={feature.title} type="button" onClick={() => {
                        carouselRef.current?.children[index]?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
                      }} aria-label={t("pwa.drawer.slideLabel", { current: index + 1, total: 4 })} aria-current={activeSlide === index ? "true" : undefined}
                        className={`h-1.5 rounded-full transition-all ${activeSlide === index ? "w-6 bg-[#16A34A]" : "w-1.5 bg-white/20"}`}
                      />
                    ))}
                  </div>
                </section>
              </>
            )}
          </div>

          <DrawerFooter className="shrink-0 gap-2 border-t border-white/[0.07] bg-[#101116] px-5 pb-[calc(env(safe-area-inset-bottom,0px)+1rem)] pt-3 sm:px-7">
            {showIosGuide ? (
              <button type="button" onClick={snooze} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#16A34A] text-sm font-bold text-white transition hover:bg-[#15803D]">
                <Check className="size-4" /> {t("pwa.drawer.iosDone")}
              </button>
            ) : (
              <>
                {installHelp && <p role="status" className="rounded-xl bg-white/[0.06] px-3 py-2 text-xs leading-relaxed text-white/65">{t("pwa.drawer.installUnavailable")}</p>}
                <button
                  type="button"
                  onClick={install}
                  disabled={installing}
                  aria-busy={installing}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#16A34A] px-4 text-sm font-bold text-white transition hover:bg-[#15803D] disabled:cursor-wait disabled:opacity-70"
                >
                  {ios ? <Apple className="size-5" /> : <Smartphone className="size-5" />}
                  {installing ? t("pwa.drawer.installing") : ios ? t("pwa.drawer.addHome") : t("pwa.drawer.install")}
                </button>
                <button type="button" onClick={snooze} className="min-h-10 w-full text-center text-sm font-semibold text-white/55 transition hover:text-white">
                  {t("pwa.drawer.continue")}
                </button>
              </>
            )}
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    </>
  );
}
