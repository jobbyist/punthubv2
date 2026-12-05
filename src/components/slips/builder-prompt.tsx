import { Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { useSession } from "@/components/session";
import { BuilderDrawer } from "@/components/slips/betslip-builder";
import { Button } from "@/components/ui/button";
import { useUserContext } from "@/components/user-context";
import { trackEvent } from "@/lib/analytics";
import { getMemberSignals } from "@/lib/member-signals.functions";
import { BUILDER, builderPromptKey, builderReleased } from "@/lib/slips/builder";
import type { MemberSignals } from "@/lib/ui-rules";
import { cn } from "@/lib/utils";

export type BuilderPlacement = "match" | "after_pick" | "discover" | "fixtures" | "slips";

/** Pixels scrolled before the floating shortcut appears. */
const SCROLL_AFTER = 900;

/**
 * Opens the Betslip Builder from where members are choosing matches. The wording follows what we know about the
 * member (the match on screen, Puntr Pro, credit balance). Nothing shows before release (admins excepted), during
 * a break, or for the rest of a day on which it was closed. Events are sent only with analytics consent.
 */
export function BuilderPrompt({
  placement,
  fixtureId,
  variant = "card",
  className,
}: {
  placement: BuilderPlacement;
  fixtureId?: string | undefined;
  variant?: "card" | "floating";
  className?: string;
}) {
  const { t } = useTranslation("slips");
  const { isAdmin } = useSession();
  const ctx = useUserContext();
  const [released, setReleased] = useState(false);
  const [signals, setSignals] = useState<MemberSignals | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const card = useRef<HTMLElement>(null);
  const seen = useRef(false);
  const dismissId = `builder:${variant}:${new Date().toISOString().slice(0, 10)}`;

  useEffect(() => setReleased(builderReleased(Date.now())), []);

  useEffect(() => {
    setSignals(null);
    if (!ctx.isSignedIn) return;
    let live = true;
    void getMemberSignals()
      .then((s) => live && setSignals(s))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [ctx.isSignedIn]);

  useEffect(() => {
    if (variant !== "floating") return;
    const check = () => setScrolled(window.scrollY > SCROLL_AFTER);
    check();
    window.addEventListener("scroll", check, { passive: true });
    return () => window.removeEventListener("scroll", check);
  }, [variant]);

  // A signed-in member sees nothing until we know they are not on a break.
  const allowed =
    ctx.ready &&
    (released || isAdmin) &&
    (!ctx.isSignedIn || (signals !== null && !signals.onBreak));
  const visible = allowed && !ctx.isDismissed(dismissId) && (variant === "card" || scrolled);
  const key = builderPromptKey(placement, signals);

  // "Shown" means it actually came into view.
  useEffect(() => {
    const el = card.current;
    if (!visible || seen.current || !el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => {
      if (seen.current || !entries.some((e) => e.isIntersecting)) return;
      seen.current = true;
      trackEvent("builder_prompt_shown", { placement, variant, message: key });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [visible, placement, variant, key]);

  if (!allowed) return null;
  const launch = () => {
    trackEvent("builder_prompt_clicked", { placement, variant, message: key });
    setOpen(true);
  };
  const dismiss = () => {
    trackEvent("builder_prompt_dismissed", { placement, variant });
    ctx.dismiss(dismissId);
  };
  const close = (
    <button
      type="button"
      aria-label={t("prompt.dismiss")}
      onClick={dismiss}
      className="grid size-9 shrink-0 place-items-center text-muted-foreground hover:bg-muted"
    >
      <X className="size-4" aria-hidden />
    </button>
  );

  return (
    <>
      {visible && variant === "floating" && (
        <aside
          ref={card}
          className="fixed bottom-24 left-3 z-30 flex items-center border border-primary bg-background shadow-lg lg:bottom-6 lg:left-6"
        >
          <Button size="sm" onClick={launch}>
            <Sparkles className="size-4" aria-hidden /> {t("builder.open")}
          </Button>
          {close}
        </aside>
      )}
      {visible && variant === "card" && (
        <aside
          ref={card}
          className={cn("card-surface flex items-start gap-3 border-primary/40 p-4", className)}
        >
          <span className="grid size-10 shrink-0 place-items-center bg-primary text-primary-foreground">
            <Sparkles className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold">{t(`prompt.${placement}.title`)}</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {t(`prompt.${placement}.body`, { max: BUILDER.maxLegs })}{" "}
              {t(`prompt.cost.${key}`, { cost: BUILDER.credits, count: signals?.balance ?? 0 })}
            </p>
            <Button size="sm" className="mt-3" onClick={launch}>
              {t("builder.open")}
            </Button>
          </div>
          {close}
        </aside>
      )}
      {open && <BuilderDrawer open={open} onOpenChange={setOpen} fixtureId={fixtureId} />}
    </>
  );
}
