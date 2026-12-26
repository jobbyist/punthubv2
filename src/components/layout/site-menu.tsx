import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { ArrowUpRight, X } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { Logo } from "@/components/brand";
import { LanguageSwitcher } from "@/components/language-switcher";
import { PuntAiLink } from "@/components/punt-ai";
import { HELPLINE_DISPLAY, HELPLINE_TEL } from "@/components/rg-notice";
import { useSession } from "@/components/session";
import { SocialLinks } from "@/components/social-links";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { usePuntPicksPublic } from "@/hooks/use-puntpicks-public";
import { useMarketAccess } from "@/lib/market/api";
import { ARENA_NAV, MENU_GROUPS, MENU_TILES, openLinks, ROADMAP_SPORT_KEYS } from "@/lib/nav";
import { npiIsNew } from "@/lib/npi-new";
import { cn } from "@/lib/utils";

let setOpenExternal: ((open: boolean) => void) | null = null;

export function openSiteMenu() {
  setOpenExternal?.(true);
}

const TILE_LOOK = {
  pitch: "bg-pitch text-white",
  mint: "bg-mint text-mint-ink",
  sun: "bg-sun text-sun-ink",
  card: "bg-card text-card-foreground",
  arena: "bg-primary text-primary-foreground",
} as const;

/** The full menu: five big destinations, then everything else in plain groups. Same menu on phone and desktop. */
export function SiteMenu() {
  const { t } = useTranslation("nav");
  const { isSignedIn, signOut } = useSession();
  const puntPicksOn = usePuntPicksPublic();
  const navigate = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  // Asked only once the menu opens, so it costs nothing on an ordinary page view.
  const market = useMarketAccess(open);

  useEffect(() => {
    setOpenExternal = setOpen;
    return () => {
      setOpenExternal = null;
    };
  }, []);
  useEffect(() => setOpen(false), [path]);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent
        side="right"
        hideClose
        className="flex w-full max-w-none flex-col gap-0 border-0 bg-surface p-0 sm:max-w-[440px]"
      >
        <SheetTitle className="sr-only">{t("menu.title")}</SheetTitle>
        <SheetDescription className="sr-only">{t("menu.description")}</SheetDescription>
        <div className="flex items-center justify-between px-5 pb-3 pt-[calc(1rem+env(safe-area-inset-top))]">
          <Logo />
          <div className="flex items-center gap-2">
            <ThemeToggle className="size-11 bg-card" />
            <SheetClose
              className="grid size-11 place-items-center rounded-full bg-card transition-colors hover:bg-muted"
              aria-label={t("mobile.closeMenu")}
            >
              <X className="size-5" aria-hidden />
            </SheetClose>
          </div>
        </div>

        <nav
          aria-label={t("menu.title")}
          className="flex-1 overflow-y-auto overscroll-contain px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))]"
        >
          <ul className="grid grid-cols-2 gap-2">
            {MENU_TILES.map(({ key, to, icon: Icon, look, ...tile }, i) => (
              <motion.li
                key={key}
                className={cn("wide" in tile && "col-span-2")}
                {...(reduce
                  ? {}
                  : { initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 } })}
                transition={{ delay: 0.04 * i, duration: 0.35, ease: [0.2, 0.8, 0.2, 1] }}
              >
                <Link
                  to={key === "fantasyArena" && isSignedIn ? ARENA_NAV.member : to}
                  onClick={close}
                  className={cn(
                    "flex rounded-[1.375rem] transition-transform active:scale-[0.98]",
                    "wide" in tile
                      ? "min-h-14 items-center gap-3 px-4"
                      : "h-28 flex-col justify-between p-4",
                    TILE_LOOK[look],
                  )}
                >
                  <Icon className="size-6" aria-hidden />
                  <span className="font-display text-lg font-extrabold leading-tight tracking-tight">
                    {t(`menu.tile.${key}`)}
                  </span>
                </Link>
              </motion.li>
            ))}
          </ul>

          <PuntAiLink
            onOpen={close}
            className="mt-2 flex min-h-14 w-full items-center gap-3 rounded-[1.375rem] bg-card px-4 text-base font-bold transition-colors hover:bg-muted [&>svg]:size-6"
          />

          {MENU_GROUPS.map((group) => (
            <section key={group.key} className="mt-6" aria-labelledby={`menu-${group.key}`}>
              <h2 id={`menu-${group.key}`} className="px-1 text-base">
                {t(`menu.group.${group.key}`)}
              </h2>
              <ul className="mt-2 overflow-hidden rounded-[1.375rem] bg-card">
                {openLinks(group.items, market?.open)
                  .filter((i) => i.key !== "puntPicks" || puntPicksOn)
                  .map(({ key, to }) => {
                    const active = path === to || path.startsWith(`${to}/`);
                    const isNew = key === "npi" && npiIsNew();
                    return (
                      <li key={key} className="border-t border-border first:border-t-0">
                        <Link
                          to={to}
                          onClick={close}
                          aria-current={active ? "page" : undefined}
                          className={cn(
                            "flex min-h-[3.25rem] items-center gap-3 px-4 text-[15px] font-semibold transition-colors hover:bg-muted",
                            active && "text-primary",
                          )}
                        >
                          <span className="flex-1">{t(`menu.item.${key}`)}</span>
                          {isNew && (
                            <span className="rounded-full bg-mint px-2.5 py-0.5 text-xs font-bold text-mint-ink">
                              {t("desktop.new")}
                            </span>
                          )}
                          <ArrowUpRight className="size-4 text-muted-foreground" aria-hidden />
                        </Link>
                      </li>
                    );
                  })}
              </ul>
            </section>
          ))}

          <section className="mt-6" aria-labelledby="menu-sports">
            <h2 id="menu-sports" className="px-1 text-base">
              {t("mobile.sports")}
            </h2>
            <ul className="mt-2 flex flex-wrap gap-2">
              {ROADMAP_SPORT_KEYS.map((sport) => (
                <li key={sport}>
                  <Link
                    to="/sports/$sport"
                    params={{ sport }}
                    onClick={close}
                    className={cn(
                      "inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold",
                      sport === "soccer"
                        ? "bg-mint text-mint-ink"
                        : "bg-card text-muted-foreground",
                    )}
                  >
                    {t(`sport.${sport}`)}
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-2 px-1 text-sm text-muted-foreground">{t("menu.sportsNote")}</p>
          </section>

          <div className="mt-6 flex items-center justify-between gap-3 px-1">
            <SocialLinks
              className="flex-wrap"
              iconClassName="size-4"
              itemClassName="grid size-11 place-items-center rounded-full bg-card text-foreground transition-colors hover:text-primary"
            />
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 px-1">
            <LanguageSwitcher />
            <button
              type="button"
              onClick={() => {
                close();
                if (isSignedIn) void signOut();
                else void navigate({ to: "/join", search: { mode: "signin" } });
              }}
              className="min-h-11 rounded-full px-4 text-sm font-bold underline underline-offset-4"
            >
              {isSignedIn ? t("mobile.logOut") : t("mobile.signIn")}
            </button>
          </div>
          <p className="mt-4 px-1 text-sm text-muted-foreground">
            {t("menu.rg")}{" "}
            <a href={HELPLINE_TEL} className="font-bold text-foreground tnum">
              {HELPLINE_DISPLAY}
            </a>
          </p>
        </nav>
      </SheetContent>
    </Sheet>
  );
}
