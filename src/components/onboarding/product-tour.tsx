import { Link, useRouterState } from "@tanstack/react-router";
import {
  Award,
  ChevronLeft,
  ChevronRight,
  Heart,
  PartyPopper,
  ReceiptText,
  Swords,
  Target,
  X,
  type LucideIcon,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { ProgressRing, SPRING } from "@/components/motion/kit";
import { useSession } from "@/components/session";
import { useUserContext } from "@/components/user-context";
import { useConsentBannerPending } from "@/hooks/use-overlay-slot";
import { trackEvent } from "@/lib/analytics";

type StepKey = "welcome" | "pick" | "duels" | "slips" | "rank" | "teams";
type Step = {
  key: StepKey;
  icon: LucideIcon;
  /** Where "Try it now" goes. The welcome step has none. */
  to?: string;
  hash?: string;
};

const STEPS: Step[] = [
  { key: "welcome", icon: PartyPopper },
  { key: "pick", icon: Target, to: "/fixtures" },
  { key: "duels", icon: Swords, to: "/duels" },
  { key: "slips", icon: ReceiptText, to: "/slips" },
  { key: "rank", icon: Award, to: "/leaderboards" },
  { key: "teams", icon: Heart, to: "/teams" },
];

/** Remembered in the on-device "tips hidden" list (puntr:context:v1), already disclosed on /cookies. */
const TOUR_TIP_ID = "product-tour-v1";
/** Members who joined within this window see the tour once by themselves. */
const NEW_MEMBER_DAYS = 14;
/** The tour opens by itself on Discover only. */
const AUTO_PATHS = new Set(["/discover"]);
/** A new member gets at least a minute with the Kickoff Quests before the tour offers itself. */
const AUTO_DELAY_MS = 60_000;
export const TOUR_EVENT = "puntr:start-tour";

/** Opens the tour on request (the "Take a tour" button). */
export function startProductTour() {
  window.dispatchEvent(new CustomEvent(TOUR_EVENT));
}

/**
 * Skippable product tour for new members, built for a phone first: a bottom sheet with one idea per step, big tap
 * targets, swipe left or right to move, progress dots and a Skip button that is always on screen. It opens once, a
 * minute after a new member (joined in the last 14 days) reaches Discover and the cookie banner is out
 * of the way. Finishing or skipping is remembered on this device in the existing on-device tips list; no new data is stored or sent.
 */
export function ProductTour() {
  const { t } = useTranslation("tour");
  const { loading, user, profile } = useSession();
  const ctx = useUserContext();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const consentPending = useConsentBannerPending();
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const [dir, setDir] = useState(1);
  const primary = useRef<HTMLButtonElement>(null);
  const userId = user?.id ?? null;

  // Automatic opening for brand-new members.
  useEffect(() => {
    if (loading || !profile || !userId || open || consentPending || !ctx.ready) return;
    if (!AUTO_PATHS.has(path) || ctx.isDismissed(TOUR_TIP_ID)) return;
    const joined = Date.parse(user?.created_at ?? "");
    if (!Number.isFinite(joined) || Date.now() - joined > NEW_MEMBER_DAYS * 86_400_000) return;
    const timer = window.setTimeout(() => {
      setIndex(0);
      setOpen(true);
      trackEvent("tour_started", { trigger: "auto" });
    }, AUTO_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [loading, profile, userId, user?.created_at, path, open, consentPending, ctx]);

  // Manual opening.
  useEffect(() => {
    const start = () => {
      if (!profile) return;
      setIndex(0);
      setOpen(true);
      trackEvent("tour_started", { trigger: "manual" });
    };
    window.addEventListener(TOUR_EVENT, start);
    return () => window.removeEventListener(TOUR_EVENT, start);
  }, [profile]);

  // Tell other floating prompts to wait, and lock page scroll while the sheet is open.
  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    root.setAttribute("data-tour-open", "true");
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      root.removeAttribute("data-tour-open");
      document.body.style.overflow = previous;
    };
  }, [open]);

  const finish = useCallback(
    (how: "done" | "skipped") => {
      ctx.dismiss(TOUR_TIP_ID);
      trackEvent(how === "done" ? "tour_completed" : "tour_skipped", { step: STEPS[index]?.key });
      setOpen(false);
    },
    [ctx, index],
  );

  const go = useCallback((to: number) => {
    setIndex((from) => {
      const next = Math.max(0, Math.min(STEPS.length - 1, to));
      setDir(next >= from ? 1 : -1);
      return next;
    });
  }, []);

  // Keyboard: Escape skips, arrows move.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish("skipped");
      if (e.key === "ArrowRight") go(index + 1);
      if (e.key === "ArrowLeft") go(index - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, index, go, finish]);

  useEffect(() => {
    if (open) primary.current?.focus();
  }, [open, index]);

  if (!open) return null;
  const step = STEPS[index]!;
  const last = index === STEPS.length - 1;
  const Icon = step.icon;

  return (
    <div
      className="fixed inset-0 z-[110] flex items-end justify-center sm:items-center"
      role="presentation"
    >
      <motion.button
        type="button"
        aria-label={t("close")}
        tabIndex={-1}
        className="absolute inset-0 bg-ink/60 backdrop-blur-[2px]"
        initial={{ opacity: reduce ? 1 : 0 }}
        animate={{ opacity: 1 }}
        onClick={() => finish("skipped")}
      />
      <motion.section
        role="dialog"
        aria-modal="true"
        aria-label={t("label")}
        className="relative w-full max-w-md overflow-hidden rounded-t-3xl border border-border bg-background shadow-2xl sm:rounded-3xl"
        style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
        initial={reduce ? false : { y: 48, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={SPRING}
        drag={reduce ? false : "x"}
        dragDirectionLock
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.18}
        onDragEnd={(_, info) => {
          if (info.offset.x < -70 || info.velocity.x < -450) go(index + 1);
          else if (info.offset.x > 70 || info.velocity.x > 450) go(index - 1);
        }}
      >
        <div className="flex items-center justify-between px-5 pt-4">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-primary">
            {t("step", { current: index + 1, total: STEPS.length })}
          </p>
          <button
            type="button"
            onClick={() => finish("skipped")}
            className="inline-flex h-10 items-center gap-1 rounded-full px-3 text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            {t("skip")}
            <X className="size-3.5" aria-hidden />
          </button>
        </div>

        <div className="min-h-[15.5rem] px-5 pb-2 pt-3">
          <AnimatePresence mode="wait" initial={false} custom={dir}>
            <motion.div
              key={step.key}
              custom={dir}
              initial={reduce ? false : { opacity: 0, x: dir * 36 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, x: dir * -36 }}
              transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
            >
              <ProgressRing
                value={(index + 1) / STEPS.length}
                size={76}
                stroke={6}
                label={t("step", { current: index + 1, total: STEPS.length })}
              >
                <Icon className="size-7 text-primary" aria-hidden />
              </ProgressRing>
              <h2 className="mt-4 text-2xl leading-tight">{t(`steps.${step.key}.title`)}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {t(`steps.${step.key}.body`)}
              </p>
              {step.to && (
                <Link
                  to={step.to as never}
                  {...(step.hash ? { hash: step.hash } : {})}
                  onClick={() => finish("done")}
                  className="mt-4 inline-flex h-11 items-center gap-1.5 rounded-md border border-primary/40 px-4 text-sm font-bold text-primary hover:bg-primary-soft"
                >
                  {t(`steps.${step.key}.cta`)}
                  <ChevronRight className="size-4" aria-hidden />
                </Link>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-border px-5 py-4">
          <button
            type="button"
            onClick={() => go(index - 1)}
            disabled={index === 0}
            aria-label={t("back")}
            className="grid size-11 place-items-center rounded-full border border-border text-foreground transition-opacity hover:bg-muted disabled:opacity-30"
          >
            <ChevronLeft className="size-5" aria-hidden />
          </button>
          <ol className="flex items-center gap-1.5" aria-hidden>
            {STEPS.map((s, i) => (
              <li
                key={s.key}
                className={`h-1.5 rounded-full transition-all ${i === index ? "w-6 bg-primary" : "w-1.5 bg-muted-foreground/30"}`}
              />
            ))}
          </ol>
          <button
            ref={primary}
            type="button"
            onClick={() => (last ? finish("done") : go(index + 1))}
            className="inline-flex h-11 min-w-[6.5rem] items-center justify-center gap-1 rounded-md bg-primary px-4 text-sm font-bold text-primary-foreground hover:bg-primary/90"
          >
            {last ? t("done") : t("next")}
            {!last && <ChevronRight className="size-4" aria-hidden />}
          </button>
        </div>
      </motion.section>
    </div>
  );
}
