import { Link, useRouterState } from "@tanstack/react-router";
import { ArrowUpRight, CalendarDays, Home, Plus, Trophy, UserPlus, Users } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { SiteMenu } from "@/components/layout/site-menu";
import { useSession } from "@/components/session";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { UserAvatar } from "@/components/user-avatar";
import { useAsync } from "@/hooks/use-async";
import { useOnboardingQuiet } from "@/hooks/use-onboarding-quiet";
import { fetchLiveFixtures } from "@/lib/fixtures";
import { ARENA_NAV, DOCK_SHEETS, type DockSheetKey } from "@/lib/nav";
import { cn } from "@/lib/utils";

const SHEET_ICONS: Record<DockSheetKey, ComponentType<{ className?: string }>> = {
  matchday: CalendarDays,
  community: Users,
};

const pathMatches = (path: string, prefixes: readonly string[]) =>
  prefixes.some((p) => path === p || path.startsWith(`${p}/`));

/** Scroll tuning: ignore movement under the threshold so finger rests and micro-scrolls never flip the dock. */
const SCROLL_DELTA = 12;
const SCROLL_TOP_ZONE = 20;

/** True while the dock is tucked away: after a sustained scroll down, until the first sustained scroll up. */
function useDockHidden() {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    let lastY = window.scrollY;
    let anchorY = lastY;
    let lastDir = 0;
    let ticking = false;

    const update = () => {
      ticking = false;
      const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      // Clamp so iOS rubber-banding above 0 or below the end is not read as a direction change.
      const y = Math.min(Math.max(window.scrollY, 0), maxY);
      if (y < SCROLL_TOP_ZONE) {
        setHidden(false);
        anchorY = y;
        lastY = y;
        lastDir = 0;
        return;
      }
      if (y === lastY) return;
      // Re-anchor whenever direction flips so the threshold measures a sustained run in one direction.
      const dir = Math.sign(y - lastY);
      if (dir !== lastDir) {
        anchorY = lastY;
        lastDir = dir;
      }
      lastY = y;
      const delta = y - anchorY;
      if (Math.abs(delta) < SCROLL_DELTA) return;
      setHidden(delta > 0);
      anchorY = y;
    };

    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return hidden;
}

const slot =
  "relative flex h-16 w-full flex-col items-center justify-center gap-1 rounded-[1.375rem] text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-volt";

/**
 * The floating bottom navigation (phones and tablets) and the site menu it shares with the header.
 * Home, Matchday, Pick, Arena, Community, Me. Pick stands out for guests and members alike, because calling a match
 * is what people come to do. Matchday and Community open a bottom sheet. Each tab is as wide as its label needs and
 * they share what is left. Under 390px the bar uses a little more of the screen, so six labels fit at 320px too.
 */
export function MobileNav() {
  const { t } = useTranslation("nav");
  const { isSignedIn, profile } = useSession();
  const onboarding = useOnboardingQuiet();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [sheet, setSheet] = useState<DockSheetKey | null>(null);
  // Keeps the last sheet's content on screen while it slides away.
  const lastSheet = useRef<DockSheetKey>("matchday");
  if (sheet) lastSheet.current = sheet;
  const { data: liveFixtures } = useAsync(() => fetchLiveFixtures(1), []);
  const live = (liveFixtures?.length ?? 0) > 0;

  useEffect(() => setSheet(null), [path]);

  // An open conversation keeps the bottom of the screen for its message box.
  // No dock on the sign-up and admin screens for guests, nor during sign-up. A new member gets it on the Matchday Hub.
  const visible =
    path !== "/join" &&
    !path.startsWith("/messages/") &&
    (isSignedIn ? !onboarding || path === "/discover" : !path.startsWith("/admin"));
  const hidden = useDockHidden();
  const active: DockSheetKey | null =
    (Object.keys(DOCK_SHEETS) as DockSheetKey[]).find((k) =>
      pathMatches(path, DOCK_SHEETS[k].match),
    ) ?? null;
  const myRecord = profile ? `/u/${profile.username}` : null;
  const onMe = Boolean(myRecord && path === myRecord);
  const onArena = pathMatches(path, [ARENA_NAV.visitor]);

  return (
    <>
      <SiteMenu />

      <Drawer open={sheet !== null} onOpenChange={(o) => !o && setSheet(null)}>
        <DrawerContent className="bg-surface pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <DrawerTitle className="px-5 pt-4 font-display text-2xl font-extrabold tracking-tight">
            {t(`mobile.dock.${lastSheet.current}`)}
          </DrawerTitle>
          <DrawerDescription className="sr-only">{t("menu.description")}</DrawerDescription>
          <ul className="grid grid-cols-2 gap-2 p-4">
            {DOCK_SHEETS[lastSheet.current].items.map(({ key, to }, i) => {
              const current = path === to || path.startsWith(`${to}/`);
              return (
                <li key={key}>
                  <Link
                    to={to}
                    onClick={() => setSheet(null)}
                    aria-current={current ? "page" : undefined}
                    className={cn(
                      "flex h-20 items-end justify-between rounded-[1.375rem] p-4 text-[15px] font-bold leading-tight transition-transform active:scale-[0.98]",
                      current
                        ? "bg-mint text-mint-ink"
                        : i === 0
                          ? "bg-pitch text-white"
                          : "bg-card text-card-foreground",
                    )}
                  >
                    {t(`menu.item.${key}`)}
                    {key === "liveScores" && live ? (
                      <span
                        className="puntr-blink mb-1 size-2.5 rounded-full bg-destructive"
                        aria-hidden
                      />
                    ) : (
                      <ArrowUpRight className="size-4 shrink-0 opacity-60" aria-hidden />
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </DrawerContent>
      </Drawer>

      {visible && (
        <div
          inert={hidden}
          data-mobile-dock={hidden ? "hidden" : "shown"}
          className={cn(
            "fixed inset-x-3 z-40 mx-auto max-[389px]:inset-x-2 max-w-md transition-transform duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none lg:hidden",
            hidden ? "translate-y-[160%]" : "translate-y-0",
          )}
          style={{ bottom: "calc(0.75rem + env(safe-area-inset-bottom))" }}
        >
          <nav
            aria-label={t("mobile.primary")}
            className="puntr-dock stage rounded-[1.75rem] p-1.5 max-[389px]:p-1 max-[339px]:tracking-tighter ring-1 ring-pitch-line shadow-[0_16px_40px_rgb(0_0_0/0.28)]"
          >
            <ul className="flex items-center [&>li]:min-w-10 [&>li]:flex-auto">
              <li>
                <Link to="/" aria-current={path === "/" ? "page" : undefined} className={slot}>
                  <DockLabel on={path === "/"} label={t("mobile.home")}>
                    <Home className="puntr-dock-icon size-5" aria-hidden />
                  </DockLabel>
                </Link>
              </li>
              <li>
                <SheetTab
                  id="matchday"
                  active={active}
                  live={live}
                  onOpen={setSheet}
                  open={sheet}
                />
              </li>
              <li className="grid shrink-0 place-items-center">
                <Link
                  to="/discover"
                  hash="quick-picks"
                  className="flex size-16 flex-col items-center justify-center rounded-[1.375rem] max-[389px]:w-13 max-[339px]:w-12 bg-volt text-xs font-extrabold text-volt-ink transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <Plus className="size-6" strokeWidth={3} aria-hidden />
                  {t("mobile.dock.pick")}
                </Link>
              </li>
              <li>
                <Link
                  to={isSignedIn ? ARENA_NAV.member : ARENA_NAV.visitor}
                  aria-label={t("menu.item.fantasyArena")}
                  aria-current={onArena ? "page" : undefined}
                  className={slot}
                >
                  <DockLabel on={onArena} label={t("mobile.dock.arena")}>
                    <Trophy className="puntr-dock-icon size-5" aria-hidden />
                  </DockLabel>
                </Link>
              </li>
              <li>
                <SheetTab id="community" active={active} onOpen={setSheet} open={sheet} />
              </li>
              <li>
                {profile ? (
                  <Link
                    to="/u/$username"
                    params={{ username: profile.username }}
                    aria-current={onMe ? "page" : undefined}
                    className={slot}
                  >
                    <DockLabel on={onMe} label={t("mobile.dock.me")}>
                      <span className="puntr-dock-icon grid size-6 place-items-center overflow-hidden rounded-full [&>*]:size-6 [&>*]:text-[10px]">
                        <UserAvatar username={profile.username} url={profile.avatar_url} />
                      </span>
                    </DockLabel>
                  </Link>
                ) : (
                  <Link to="/join" className={slot}>
                    <DockLabel on={false} label={t("mobile.dock.join")}>
                      <UserPlus className="puntr-dock-icon size-5" aria-hidden />
                    </DockLabel>
                  </Link>
                )}
              </li>
            </ul>
          </nav>
        </div>
      )}
    </>
  );
}

function SheetTab({
  id,
  active,
  open,
  live = false,
  onOpen,
}: {
  id: DockSheetKey;
  active: DockSheetKey | null;
  open: DockSheetKey | null;
  live?: boolean;
  onOpen: (key: DockSheetKey) => void;
}) {
  const { t } = useTranslation("nav");
  const Icon = SHEET_ICONS[id];
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      aria-expanded={open === id}
      aria-current={active === id ? "page" : undefined}
      onClick={() => onOpen(id)}
      className={slot}
    >
      <DockLabel on={active === id} label={t(`mobile.dock.${id}`)}>
        <span className="relative">
          <Icon className="puntr-dock-icon size-5" />
          {live && (
            <>
              <span
                className="puntr-blink absolute -right-1.5 -top-1 size-2 rounded-full bg-[#ff5a5f]"
                aria-hidden
              />
              <span className="sr-only">{t("desktop.liveMatches")}</span>
            </>
          )}
        </span>
      </DockLabel>
    </button>
  );
}

/** Icon and label, with one shared highlight that slides to the tab you moved to. */
function DockLabel({ on, label, children }: { on: boolean; label: string; children: ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <>
      {on && (
        <motion.span
          aria-hidden="true"
          {...(reduce ? {} : { layoutId: "puntr-dock-pill" })}
          transition={{ type: "spring", stiffness: 520, damping: 40, mass: 0.8 }}
          className="absolute inset-0 rounded-[1.375rem] bg-pitch-raised"
        />
      )}
      <span
        className={cn(
          "relative flex max-w-full flex-col items-center gap-1",
          on ? "text-volt" : "text-white/85",
        )}
      >
        {children}
        <span className="max-w-full truncate pr-px">{label}</span>
      </span>
    </>
  );
}
