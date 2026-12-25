import { PuntAiLink } from "@/components/punt-ai";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  ChevronDown,
  ClipboardCheck,
  Swords,
  Target,
  BarChart3,
  Gift,
  LayoutDashboard,
  Link2,
  Lock,
  LogOut,
  Share2,
  ShieldCheck,
  Ticket,
  UserCog,
  Wallet,
  Bug,
  MessageSquare,
  Star,
  type LucideIcon,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useTranslation } from "react-i18next";

import { Logo } from "@/components/brand";
import { openSiteMenu } from "@/components/layout/site-menu";
import { Button } from "@/components/ui/button";
import { useSession } from "@/components/session";
import { useUserContext } from "@/components/user-context";
import { UserAvatar } from "@/components/user-avatar";
import { usePoints } from "@/hooks/use-points";
import { useAsync } from "@/hooks/use-async";
import { useEffect, useState } from "react";
import { points as formatPoints } from "@/lib/format";
import { ARENA_NAV, HEADER_LINKS } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { fetchLiveFixtures } from "@/lib/fixtures";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { NotificationBell } from "@/components/notification-bell";
import { SearchTrigger } from "@/components/search/search-trigger";
import { SiteSearch } from "@/components/search/site-search";
import { copyInviteLink } from "@/lib/invite";
import { toast } from "sonner";
import { analytics } from "@/lib/analytics";
import { inviteText, whatsappUrl } from "@/lib/referral";

/** One account-menu row: icon, label, consistent spacing. */
function MenuItem({
  icon: Icon,
  label,
  onSelect,
  className = "",
}: {
  icon: LucideIcon;
  label: string;
  onSelect: () => void;
  className?: string;
}) {
  return (
    <DropdownMenuItem onSelect={onSelect} className={`gap-2.5 px-2 py-2 ${className}`}>
      <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <span className="truncate">{label}</span>
    </DropdownMenuItem>
  );
}

function isActive(path: string, to: string) {
  return path === to || (to !== "/" && path.startsWith(to + "/"));
}

export function SiteHeader() {
  const { t } = useTranslation("nav");
  const { isSignedIn, profile, signOut, isAdmin } = useSession();
  const { hasAccount, ready: ctxReady } = useUserContext();
  const pp = usePoints();
  const navigate = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const { data: liveFixtures } = useAsync(() => fetchLiveFixtures(1), []);

  const reduce = useReducedMotion();
  const live = (liveFixtures?.length ?? 0) > 0;

  // The bar lifts off the page once you scroll, so it never blends into the content passing under it.
  const [lifted, setLifted] = useState(false);
  useEffect(() => {
    const onScroll = () => setLifted(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "sticky top-0 z-40 transition-[background-color,box-shadow] duration-200",
        lifted ? "bg-card/95 shadow-[0_1px_0_var(--color-border)] backdrop-blur-xl" : "bg-surface",
      )}
    >
      <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between gap-2 px-4 sm:px-6 lg:h-20">
        <Logo className="shrink-0" />

        <nav aria-label={t("header.desktopNavigation")} className="hidden lg:block">
          <ul className="flex items-center gap-1 rounded-full bg-muted/70 p-1">
            {HEADER_LINKS.map(({ key, to, ...link }) => {
              const active = isActive(path, to);
              return (
                <li key={key} className={cn("relative", "roomy" in link && "hidden xl:block")}>
                  {active && (
                    <motion.span
                      aria-hidden="true"
                      {...(reduce ? {} : { layoutId: "puntr-header-pill" })}
                      transition={{ type: "spring", stiffness: 480, damping: 38 }}
                      className="absolute inset-0 rounded-full bg-foreground"
                    />
                  )}
                  <Link
                    to={key === "fantasyArena" && isSignedIn ? ARENA_NAV.member : to}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "relative inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-full px-3 text-[15px] font-semibold transition-colors xl:max-[1365px]:px-2.5",
                      active ? "text-background" : "text-foreground hover:text-primary",
                    )}
                  >
                    {t(`menu.item.${key}`)}
                    {key === "matchday" && live && (
                      <>
                        <span
                          aria-hidden="true"
                          className="puntr-blink size-2 rounded-full bg-destructive"
                        />
                        <span className="sr-only">{t("desktop.liveMatches")}</span>
                      </>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="flex shrink-0 items-center justify-end gap-1.5 sm:gap-2">
          <SearchTrigger />
          <SiteSearch />
          <PuntAiLink className="hidden h-11 shrink-0 items-center gap-2 rounded-full bg-card px-4 text-sm font-bold transition-colors hover:bg-muted sm:inline-flex lg:max-[1365px]:gap-0 lg:max-[1365px]:px-3 lg:max-[1365px]:text-[0px] [&>svg]:size-5" />
          {isSignedIn && pp.enabled && pp.balance !== null && (
            <Link
              to="/rewards"
              aria-label={`${t("header.balance")}: ${formatPoints(pp.balance)}`}
              className="hidden h-11 items-center gap-1.5 rounded-full bg-mint px-4 text-sm font-extrabold text-mint-ink tnum md:inline-flex lg:max-xl:hidden"
            >
              <Star className="size-4 fill-current" aria-hidden />
              {formatPoints(pp.balance)}
            </Link>
          )}
          {isSignedIn && profile && <NotificationBell />}
          {isSignedIn && profile ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label={t("header.accountMenu", { username: profile.username })}
                  className="flex items-center gap-1.5 h-11 rounded-full bg-card p-1 pr-2.5 text-sm font-semibold transition-colors hover:bg-muted max-sm:pr-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <UserAvatar username={profile.username} url={profile.avatar_url} />
                  <ChevronDown className="hidden size-4 text-muted-foreground sm:block" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64 p-1.5">
                <DropdownMenuLabel className="flex items-center gap-3 px-2 py-2">
                  <UserAvatar username={profile.username} url={profile.avatar_url} />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-bold">{profile.username}</span>
                    {profile.founding_number && (
                      <span className="block text-xs font-normal text-muted-foreground">
                        {t("header.founding", { number: profile.founding_number })}
                      </span>
                    )}
                  </span>
                </DropdownMenuLabel>
                {pp.enabled && (
                  <DropdownMenuItem
                    onSelect={() => navigate({ to: "/wallet" })}
                    className="mx-1 mb-1 justify-between rounded-md bg-primary-soft px-3 py-2 text-primary focus:bg-primary-soft"
                  >
                    <span className="text-xs font-semibold">{t("header.balance")}</span>
                    <span className="text-sm font-bold tnum">
                      {pp.balance !== null ? formatPoints(pp.balance) : "-"}
                    </span>
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuLabel className="px-2 pb-1 pt-1.5 text-xs font-bold text-muted-foreground">
                  {t("header.groups.activity")}
                </DropdownMenuLabel>
                <MenuItem
                  icon={BarChart3}
                  label={t("header.myRecord")}
                  onSelect={() =>
                    navigate({ to: "/u/$username", params: { username: profile.username } })
                  }
                />
                <MenuItem
                  icon={Ticket}
                  label={t("header.mySlips")}
                  onSelect={() => navigate({ to: "/slips" })}
                />
                <MenuItem
                  icon={Swords}
                  label={t("header.myDuels")}
                  onSelect={() => navigate({ to: "/duels" })}
                />
                {profile.founding_number && (
                  <MenuItem
                    icon={Target}
                    label={t("header.practice")}
                    onSelect={() => navigate({ to: "/practice" })}
                  />
                )}
                <DropdownMenuSeparator />
                <DropdownMenuLabel className="px-2 pb-1 pt-1.5 text-xs font-bold text-muted-foreground">
                  {t("header.groups.money")}
                </DropdownMenuLabel>
                <MenuItem
                  icon={Wallet}
                  label={t("header.wallet")}
                  onSelect={() => navigate({ to: "/wallet" })}
                />
                {pp.enabled && (
                  <MenuItem
                    icon={Gift}
                    label={t("header.puntPoints")}
                    onSelect={() => navigate({ to: "/rewards" })}
                  />
                )}
                {profile.referral_code && (
                  <>
                    <MenuItem
                      icon={Link2}
                      label={t("header.copyInvite")}
                      onSelect={async () => {
                        const code = profile.referral_code!;
                        if (await copyInviteLink(code)) toast.success(t("header.invite"));
                      }}
                    />
                    <MenuItem
                      icon={Share2}
                      label={t("header.shareInvite")}
                      onSelect={() => {
                        analytics.shareClicked("invite");
                        window.open(
                          whatsappUrl(inviteText(profile.referral_code!)),
                          "_blank",
                          "noopener,noreferrer",
                        );
                      }}
                    />
                    <MenuItem
                      icon={Gift}
                      label={t("header.referralProgram")}
                      onSelect={() => navigate({ to: "/referrals" })}
                    />
                  </>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuLabel className="px-2 pb-1 pt-1.5 text-xs font-bold text-muted-foreground">
                  {t("header.groups.settings")}
                </DropdownMenuLabel>
                <MenuItem
                  icon={UserCog}
                  label={t("header.account")}
                  onSelect={() => navigate({ to: "/account" })}
                />
                <MenuItem
                  icon={ShieldCheck}
                  label={t("header.security")}
                  onSelect={() => navigate({ to: "/account/security" })}
                />
                <MenuItem
                  icon={Lock}
                  label={t("header.privacy")}
                  onSelect={() => navigate({ to: "/account/privacy" })}
                />
                <DropdownMenuSeparator />
                <DropdownMenuLabel className="px-2 pb-1 pt-1.5 text-xs font-bold text-muted-foreground">
                  Help & feedback
                </DropdownMenuLabel>
                <MenuItem
                  icon={MessageSquare}
                  label="Send feedback or suggestions"
                  onSelect={() => navigate({ to: "/feedback" })}
                />
                <MenuItem
                  icon={Bug}
                  label="Report a bug or abuse"
                  onSelect={() => navigate({ to: "/feedback" })}
                />
                {isAdmin && (
                  <MenuItem
                    icon={LayoutDashboard}
                    label={t("header.admin")}
                    onSelect={() => navigate({ to: "/admin" })}
                  />
                )}
                {isAdmin && (
                  <MenuItem
                    icon={ClipboardCheck}
                    label="Founding HQ"
                    onSelect={() => window.location.assign("/admin/founding-hq")}
                  />
                )}
                <DropdownMenuSeparator />
                <MenuItem
                  icon={LogOut}
                  label={t("header.signOut")}
                  onSelect={() => void signOut()}
                  className="text-destructive focus:text-destructive"
                />
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <>
              {ctxReady && hasAccount ? (
                // Someone has signed in on this device before: lead with Sign in, keep Join as the quiet link.
                <>
                  <Link
                    to="/join"
                    search={{ mode: "create" }}
                    className="hidden whitespace-nowrap rounded-md px-2 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground sm:inline-flex"
                  >
                    {t("header.getEarlyAccess")}
                  </Link>
                  <Button
                    asChild
                    className="h-11 whitespace-nowrap rounded-full px-4 text-sm font-bold"
                  >
                    <Link to="/join" search={{ mode: "signin" }}>
                      {t("header.signIn")}
                    </Link>
                  </Button>
                </>
              ) : (
                <>
                  <Link
                    to="/join"
                    search={{ mode: "signin" }}
                    className="hidden whitespace-nowrap rounded-md px-2 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground sm:inline-flex"
                  >
                    {t("header.signIn")}
                  </Link>
                  <Button
                    asChild
                    // Until the context is ready we can't tell a returning user from a new one, so hold the
                    // space and reveal the right button once, instead of swapping labels after paint.
                    className={`h-11 whitespace-nowrap rounded-full px-4 text-sm font-bold ${ctxReady ? "" : "invisible"}`}
                  >
                    <Link to="/join" tabIndex={ctxReady ? undefined : -1}>
                      {t("header.getEarlyAccess")}
                    </Link>
                  </Button>
                </>
              )}
            </>
          )}
          <button
            type="button"
            onClick={openSiteMenu}
            aria-label={t("header.openMenu")}
            aria-haspopup="dialog"
            className="grid size-11 shrink-0 place-items-center rounded-full bg-foreground text-background transition-transform active:scale-95"
          >
            <svg
              viewBox="0 0 20 20"
              className="size-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M3 7h14M7 13h10" />
            </svg>
          </button>
        </div>
      </div>
    </header>
  );
}
