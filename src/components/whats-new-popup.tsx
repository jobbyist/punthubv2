import { useOnboardingQuiet } from "@/hooks/use-onboarding-quiet";
import { useRouter } from "@tanstack/react-router";
import { X, Megaphone } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import { useConsentBannerPending, useOverlaySlot } from "@/hooks/use-overlay-slot";
import { trackEvent } from "@/lib/analytics";
import { releaseSlug } from "@/lib/analytics-events";
import { fetchPopups, markPopupSeen, type Popup } from "@/lib/whats-new";

const SHOW_MS = 12_000;

/** New features and platform updates, shown once to each signed-in member for a few seconds. */
export function WhatsNewPopup() {
  const { t } = useTranslation("common");
  const { profile } = useSession();
  const router = useRouter();
  const [queue, setQueue] = useState<{ user: string; items: Popup[] } | null>(null);
  const [paused, setPaused] = useState(false);
  const consentPending = useConsentBannerPending();
  const onboarding = useOnboardingQuiet();
  const userId = profile?.id ?? "demo-user"; // REVIEW ONLY
  const current = queue && queue.user === userId ? queue.items[0] : undefined;
  const { bottom, blocked } = useOverlaySlot(Boolean(current));
  const visible = Boolean(current) && (current?.id === "demo" || (!onboarding && !consentPending && !blocked)); // REVIEW ONLY

  useEffect(() => {
    if (!userId) return;
    let live = true;
    void fetchPopups(userId).then((items) => live && setQueue({ user: userId, items }));
    return () => {
      live = false;
    };
  }, [userId]);

  const next = (how: "close" | "timeout" | "open" = "close") => {
    if (current && how !== "open")
      trackEvent("release_popup_dismissed", { slug: releaseSlug(current.target_url), reason: how });
    setPaused(false);
    setQueue((q) => (q ? { ...q, items: q.items.slice(1) } : q));
  };

  // Marked as seen only once it is really on screen.
  const id = current?.id;
  useEffect(() => {
    if (visible && userId && id) void markPopupSeen(userId, id);
  }, [visible, userId, id]);
  const shownSlug = visible ? releaseSlug(current?.target_url) : null;
  useEffect(() => {
    if (shownSlug && id) trackEvent("release_popup_shown", { slug: shownSlug });
    // One event per pop-up on screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, shownSlug !== null]);

  useEffect(() => {
    if (!visible || paused) return;
    const timer = window.setTimeout(() => next("timeout"), SHOW_MS);
    return () => window.clearTimeout(timer);
  }, [visible, paused, id]);

  if (!visible || !current) return null;
  const url = current.target_url;
  return (
    <aside
      role="status"
      style={{ bottom }}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="fixed inset-x-4 z-50 border border-primary bg-card p-4 shadow-lg sm:left-auto sm:right-4 sm:w-[360px]"
    >
      <div className="flex items-start gap-3">
        <Megaphone className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold text-primary">{t("whatsNew.label")}</p>
          <p className="text-sm font-bold">{current.title}</p>
          <p className="mt-1 text-sm text-muted-foreground">{current.message}</p>
          {url && (
            <Button
              size="sm"
              className="mt-3"
              onClick={() => {
                trackEvent("release_popup_opened", { slug: releaseSlug(url) });
                next("open");
                if (url.startsWith("/")) router.history.push(url);
                else window.open(url, "_blank", "noopener,noreferrer");
              }}
            >
              {t("whatsNew.open")}
            </Button>
          )}
        </div>
        <button
          type="button"
          onClick={() => next("close")}
          aria-label={t("whatsNew.close")}
          className="p-1"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>
    </aside>
  );
}
