import { useOnboardingQuiet } from "@/hooks/use-onboarding-quiet";
import "@/components/punt-feature-experience.css";
import { useRouterState } from "@tanstack/react-router";
import { motion } from "motion/react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { PuntAiMark } from "@/components/punt-ai-logo";
import { useSession } from "@/components/session";
import { clampTabPosition, puntAiTabHiddenOn, tabTop } from "@/lib/punt-ai-ui";

const COLLAPSED_KEY = "puntr:punt-ai:notch-dismissed";
const POSITION_KEY = "puntr:punt-ai:notch-position";

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage can be blocked; the choice then lasts for this page.
  }
}

/** The PUNT AI tab on the screen edge. Collapses to a handle, tucks away while scrolling and can be dragged. */
export function PuntAiNotch({ onOpen }: { onOpen: () => void }) {
  const onboarding = useOnboardingQuiet();
  const { t } = useTranslation("punt-ai");
  const path = useRouterState({ select: (s) => s.location.pathname });
  const { user } = useSession();
  const [ready, setReady] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [position, setPosition] = useState(1);
  const [scrolling, setScrolling] = useState(false);
  const dragged = useRef(false);
  const tab = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setCollapsed(read(COLLAPSED_KEY) === "yes");
    setPosition(clampTabPosition(Number(read(POSITION_KEY) ?? 1)));
    setReady(true);
  }, []);

  useEffect(() => {
    let timer = 0;
    const onScroll = () => {
      setScrolling(true);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setScrolling(false), 600);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.clearTimeout(timer);
    };
  }, []);

  if (!ready || !user || onboarding || puntAiTabHiddenOn(path)) return null;

  const toggle = (next: boolean) => {
    write(COLLAPSED_KEY, next ? "yes" : "no");
    setCollapsed(next);
  };

  return (
    <motion.div
      ref={tab}
      key={`${position}-${collapsed}`}
      drag="y"
      dragMomentum={false}
      dragElastic={0}
      onDragStart={() => (dragged.current = true)}
      onDragEnd={() => {
        // From where the tab really is: its place on screen can be held back by the header or the bottom bar.
        const top = tab.current?.getBoundingClientRect().top ?? 0;
        const next = clampTabPosition((top + 64) / window.innerHeight);
        write(POSITION_KEY, String(next));
        setPosition(next);
        window.setTimeout(() => (dragged.current = false), 0);
      }}
      style={{ top: tabTop(position), touchAction: "none" }}
      className="punt-ai-notch-launcher fixed right-0 z-45 -mt-16"
    >
      <div
        className={`flex flex-col overflow-hidden rounded-l-2xl border-y-2 border-l-2 border-primary bg-ink text-ink-foreground shadow-lift transition-transform duration-200 motion-reduce:transition-none ${
          scrolling && !collapsed ? "translate-x-5" : ""
        }`}
      >
        {collapsed ? (
          <button
            type="button"
            onClick={() => !dragged.current && toggle(false)}
            aria-label={t("notch.expand")}
            className="grid h-14 w-4 place-items-center"
          >
            <ChevronLeft className="size-3" />
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={() => !dragged.current && onOpen()}
              aria-label={t("notch.open")}
              className="flex w-8 flex-col items-center gap-2 px-1 py-2 hover:bg-ink/90"
            >
              <PuntAiMark className="size-5" />
              <span
                aria-hidden="true"
                className="flex items-center gap-1 font-display text-[11px] font-extrabold tracking-wide [writing-mode:vertical-rl]"
              >
                PUNT{" "}
                <span className="rounded-full bg-primary px-0.5 py-1 text-primary-foreground">
                  AI
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => !dragged.current && toggle(true)}
              aria-label={t("notch.collapse")}
              className="grid h-7 place-items-center border-t border-ink-foreground/20 text-ink-foreground/60 hover:text-ink-foreground"
            >
              <ChevronRight className="size-3" />
            </button>
          </>
        )}
      </div>
    </motion.div>
  );
}
