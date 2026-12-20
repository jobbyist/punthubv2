import { miniLeaguesIsNew } from "@/lib/mini-leagues-new";
import { PuntAiLink } from "@/components/punt-ai";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  Activity,
  LayoutList,
  Shirt,
  CalendarDays,
  ChevronDown,
  ClipboardCheck,
  Coins,
  Flag,
  Goal,
  Info,
  LifeBuoy,
  Map,
  Menu,
  Radio,
  Swords,
  Target,
  Trophy,
  Users,
  Wrench,
  Building2,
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
  HeartHandshake,
  MessageSquare,
  PenLine,
  Star,
  Medal,
  type LucideIcon,
  BookOpen,
} from "lucide-react";
import { useTranslation } from "react-i18next";

import { npiIsNew } from "@/lib/npi-new";

import { Logo } from "@/components/brand";
import { openMobileMenu } from "@/components/layout/mobile-nav";
import { Button } from "@/components/ui/button";
import { useSession } from "@/components/session";
import { useUserContext } from "@/components/user-context";
import { UserAvatar } from "@/components/user-avatar";
import { usePoints } from "@/hooks/use-points";
import { usePuntPicksPublic } from "@/hooks/use-puntpicks-public";
import { puntPicksIsNew } from "@/lib/puntpicks";
import { useAsync } from "@/hooks/use-async";
import { useEffect, useState } from "react";
import { points as formatPoints } from "@/lib/format";
import { fetchLiveFixtures } from "@/lib/fixtures";
import { competitions, type CompetitionKey } from "@/lib/sports/competitions";
import { STANDINGS_LAUNCH_KEYS } from "@/lib/pfie/standings";
import { STANDINGS_FEED_ONLY_KEYS } from "@/lib/pfie/standings-feed";
import { fetchSyncStatuses, freshStandingsKeys } from "@/lib/standings-data";
import type { RoadmapSport } from "@/lib/roadmap";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from "@/components/ui/dropdown-menu";
import { NotificationBell } from "@/components/notification-bell";
import { ThemeToggle } from "@/components/theme-toggle";
import { SearchTrigger } from "@/components/search/search-trigger";
import { SiteSearch } from "@/components/search/site-search";
import { copyInviteLink } from "@/lib/invite";
import { toast } from "sonner";
import { analytics } from "@/lib/analytics";
import { inviteText, whatsappUrl } from "@/lib/referral";

const featuredSports: { key: RoadmapSport; labelKey: string; icon: LucideIcon }[] = [
  { key: "soccer", labelKey: "soccer", icon: Goal },
  { key: "basketball", labelKey: "basketball", icon: Activity },
  { key: "rugby", labelKey: "rugby", icon: Flag },
  { key: "racing", labelKey: "racing", icon: Trophy },
  { key: "tennis", labelKey: "tennis", icon: Target },
  { key: "cricket", labelKey: "cricket", icon: Activity },
  { key: "combat", labelKey: "combat", icon: Swords },
];

/** Competitions that have a league table on /tables (same list the tables page uses). */
const LAUNCH_TABLE_KEYS: readonly CompetitionKey[] = STANDINGS_LAUNCH_KEYS;
const FEED_TABLE_KEYS: readonly CompetitionKey[] = STANDINGS_FEED_ONLY_KEYS;

/**
 * Which competitions link to their league table. Launch tables always do. Feed-only tables do while their last
 * refresh is recent, as on /tables; until the refresh status loads they link to the table and /tables explains.
 * Everything else (cups, tournaments, a league with no table this season) links to its fixtures in the Matchday Hub.
 */
function useTableKeys(open: boolean): ReadonlySet<CompetitionKey> {
  const [fresh, setFresh] = useState<CompetitionKey[] | null>(null);
  const [asked, setAsked] = useState(false);
  useEffect(() => {
    if (!open || asked) return;
    setAsked(true);
    fetchSyncStatuses()
      .then((statuses) => setFresh(freshStandingsKeys(FEED_TABLE_KEYS, statuses)))
      .catch((e: unknown) => console.error("header table status failed", e));
  }, [open, asked]);
  return new Set([...LAUNCH_TABLE_KEYS, ...(fresh ?? FEED_TABLE_KEYS)]);
}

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

type NavItem = {
  key: string;
  to: string;
  icon: LucideIcon;
  badge?: boolean;
  puntPicks?: boolean;
  leagues?: boolean;
  npi?: boolean;
};
type NavGroup = { key: string; icon: LucideIcon; items: readonly NavItem[]; sports?: boolean };

/** Desktop groups mirror the mobile menu: same destinations, grouped so nothing needs a long "More" list. */
const NAV_GROUPS: readonly NavGroup[] = [
  {
    key: "community",
    icon: Users,
    items: [
      { key: "discussions", to: "/forum", icon: MessageSquare },
      { key: "duels", to: "/duels", icon: Swords },
      { key: "leagues", to: "/leagues", icon: Medal, leagues: true },
      { key: "leaderboards", to: "/leaderboards", icon: Trophy },
      { key: "tipsterSupport", to: "/tipster-support", icon: HeartHandshake },
      { key: "newsroom", to: "/newsroom", icon: Radio },
      { key: "npi", to: "/no-punt-intended", icon: BookOpen, npi: true },
    ],
  },
  {
    key: "sports",
    icon: Goal,
    sports: true,
    items: [
      { key: "leagueDirectory", to: "/competitions", icon: LayoutList },
      { key: "fixtures", to: "/fixtures", icon: CalendarDays },
      { key: "results", to: "/results", icon: ClipboardCheck },
      { key: "tables", to: "/tables", icon: BarChart3 },
      { key: "liveScores", to: "/live-scores", icon: Radio },
      { key: "teams", to: "/teams", icon: Shirt },
    ],
  },
  {
    key: "tools",
    icon: Wrench,
    items: [
      { key: "puntPicks", to: "/puntpicks", icon: PenLine, puntPicks: true },
      { key: "bettingTools", to: "/tools", icon: Wrench },
      { key: "bookmakers", to: "/bookmakers", icon: Building2 },
      { key: "fantasyArena", to: "/fantasy-arena", icon: Target, badge: true },
    ],
  },
  {
    key: "rewards",
    icon: Gift,
    items: [
      { key: "puntPoints", to: "/puntpoints", icon: Star },
      { key: "pricing", to: "/pricing", icon: Coins },
      { key: "referrals", to: "/referrals", icon: Gift },
    ],
  },
  {
    key: "more",
    icon: Info,
    items: [
      { key: "about", to: "/about", icon: Info },
      { key: "roadmap", to: "/roadmap", icon: Map },
      { key: "support", to: "/support", icon: LifeBuoy },
      { key: "feedback", to: "/feedback", icon: Bug },
      { key: "brandAmbassadors", to: "/brand-ambassadors", icon: Users },
      { key: "responsiblePlay", to: "/responsible-play", icon: ShieldCheck },
    ],
  },
];

function GroupMenu({
  group,
  path,
  t,
}: {
  group: NavGroup;
  path: string;
  t: (key: string) => string;
}) {
  const puntPicksOn = usePuntPicksPublic();
  const items = group.items.filter((i) => !i.puntPicks || puntPicksOn);
  const open = items.some((i) => isActive(path, i.to));
  const [menuOpen, setMenuOpen] = useState(false);
  const tableKeys = useTableKeys(Boolean(group.sports) && menuOpen);
  const tables = competitions.filter((c) => tableKeys.has(c.key));
  const fixturesOnly = competitions.filter((c) => !tableKeys.has(c.key));
  const itemClass = "cursor-pointer rounded-lg px-3 py-2.5";
  return (
    <DropdownMenu onOpenChange={setMenuOpen}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={`inline-flex h-10 shrink-0 whitespace-nowrap items-center gap-1.5 rounded-lg px-2.5 text-sm font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 data-[state=open]:bg-muted 2xl:px-3 ${open ? "text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
        >
          {t(`desktop.groups.${group.key}`)}
          <ChevronDown className="size-3.5 opacity-60" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" sideOffset={10} className="w-72 rounded-xl p-2 shadow-xl">
        <DropdownMenuLabel>{t(`desktop.groups.${group.key}`)}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {items.map(({ key, to, icon: Icon, badge, puntPicks, leagues, npi }) => (
          <DropdownMenuItem key={key} asChild className={itemClass}>
            <Link to={to} className={isActive(path, to) ? "text-primary" : ""}>
              <Icon className="size-4 text-muted-foreground" />
              <span className="flex-1">{t(`desktop.items.${key}`)}</span>
              {badge && (
                <span className="text-[10px] font-bold uppercase tracking-wide text-primary">
                  {t("desktop.inDevelopment")}
                </span>
              )}
              {puntPicks && puntPicksIsNew() && (
                <span className="bg-primary px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-primary-foreground">
                  {t("desktop.new")}
                </span>
              )}
              {npi && npiIsNew() && (
                <span className="bg-primary px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-primary-foreground">
                  {t("desktop.new")}
                </span>
              )}
              {leagues && miniLeaguesIsNew() && (
                <span className="bg-primary px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-primary-foreground">
                  {t("desktop.new")}
                </span>
              )}
              {isActive(path, to) && <span className="size-1.5 rounded-full bg-primary" />}
            </Link>
          </DropdownMenuItem>
        ))}
        {group.sports && (
          <>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger className={itemClass}>
                <Trophy className="size-4 text-muted-foreground" />
                {t("desktop.items.featuredSports")}
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent className="w-56 rounded-xl p-2">
                {featuredSports.map(({ key, labelKey, icon: Icon }) => (
                  <DropdownMenuItem
                    key={key}
                    asChild
                    className="cursor-pointer rounded-lg px-3 py-2"
                  >
                    <Link to="/sports/$sport" params={{ sport: key }}>
                      <Icon className="size-4 text-muted-foreground" />
                      {t(`sport.${labelKey}`)}
                    </Link>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger className={itemClass}>
                <CalendarDays className="size-4 text-muted-foreground" />
                {t("desktop.items.competitions")}
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent className="max-h-[70vh] w-72 overflow-y-auto rounded-xl p-2">
                <DropdownMenuLabel className="px-3 pb-1 pt-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  {t("desktop.items.leagueTables")}
                </DropdownMenuLabel>
                {tables.map((competition) => (
                  <DropdownMenuItem
                    key={competition.key}
                    asChild
                    className="cursor-pointer rounded-lg px-3 py-2"
                  >
                    <Link to="/tables" search={{ league: competition.key }}>
                      <BarChart3 className="size-4 text-muted-foreground" />
                      <span className="flex-1">{competition.name}</span>
                    </Link>
                  </DropdownMenuItem>
                ))}
                {fixturesOnly.length > 0 && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuLabel className="px-3 pb-1 pt-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      {t("desktop.items.fixturesOnly")}
                    </DropdownMenuLabel>
                    {fixturesOnly.map((competition) => (
                      <DropdownMenuItem
                        key={competition.key}
                        asChild
                        className="cursor-pointer rounded-lg px-3 py-2"
                      >
                        <Link to="/discover" search={{ competition: competition.name }}>
                          <CalendarDays className="size-4 text-muted-foreground" />
                          <span className="flex-1">{competition.name}</span>
                        </Link>
                      </DropdownMenuItem>
                    ))}
                  </>
                )}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function SiteHeader() {
  const { t } = useTranslation("nav");
  const { isSignedIn, profile, signOut, isAdmin } = useSession();
  const { hasAccount, ready: ctxReady } = useUserContext();
  const pp = usePoints();
  const navigate = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const { data: liveFixtures } = useAsync(() => fetchLiveFixtures(1), []);

  // Home is the logo; only the Matchday Hub sits beside the groups, so the row fits without overlapping.
  const directLinks = [{ key: "fixtures", to: "/discover" }] as const;

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6 lg:h-[72px] xl:gap-3">
        <div className="flex min-w-0 shrink-0 items-center gap-2">
          {/* Phones and tablets: the full menu opens from here now that the dock has no More tab. */}
          <button
            type="button"
            onClick={openMobileMenu}
            aria-label={t("header.openMenu")}
            aria-haspopup="dialog"
            className="grid size-10 shrink-0 place-items-center rounded-lg border border-border text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <Menu className="size-5" />
          </button>
          <Logo />
        </div>

        <nav
          aria-label={t("header.desktopNavigation")}
          className="hidden"
        >
          {directLinks.map(({ key, to }) => {
            const active = isActive(path, to);
            return (
              <Link
                key={key}
                to={to}
                aria-current={active ? "page" : undefined}
                className={`inline-flex h-10 shrink-0 whitespace-nowrap items-center gap-2 rounded-lg px-2.5 text-sm font-semibold transition-colors hover:bg-muted hover:text-foreground 2xl:px-3 ${active ? "text-primary" : "text-muted-foreground"}`}
              >
                {t(`desktop.direct.${key}`)}
                {key === "fixtures" && (liveFixtures?.length ?? 0) > 0 && (
                  <>
                    <span
                      aria-hidden="true"
                      className="size-2 rounded-full bg-emerald-500 shadow-[0_0_8px_2px_rgb(16_185_129/45%)] motion-safe:animate-pulse"
                    />
                    <span className="sr-only">{t("desktop.liveMatches")}</span>
                  </>
                )}
              </Link>
            );
          })}

          {NAV_GROUPS.map((group) => (
            <GroupMenu key={group.key} group={group} path={path} t={t} />
          ))}
        </nav>

        <div className="flex shrink-0 items-center justify-end gap-2">
          <SearchTrigger />
          <SiteSearch />
          <PuntAiLink className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/10 px-2.5 text-[0px] font-bold text-primary transition-colors hover:bg-primary/15 sm:text-xs [&>svg]:size-4" />
          <ThemeToggle />
          {isSignedIn && profile && <NotificationBell />}
          {isSignedIn && profile ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label={t("header.accountMenu", { username: profile.username })}
                  className="flex items-center gap-1.5 rounded-full border border-border py-1 pl-1 pr-2.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <UserAvatar username={profile.username} url={profile.avatar_url} />
                  <span className="hidden max-w-[10rem] truncate sm:inline xl:hidden 2xl:inline 2xl:max-w-[8rem]">
                    {profile.username}
                  </span>
                  <ChevronDown className="size-4 text-muted-foreground" />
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
                    <span className="text-xs font-semibold uppercase tracking-wide">
                      {t("header.balance")}
                    </span>
                    <span className="text-sm font-bold tnum">
                      {pp.balance !== null ? formatPoints(pp.balance) : "-"}
                    </span>
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuLabel className="px-2 pb-1 pt-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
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
                <DropdownMenuLabel className="px-2 pb-1 pt-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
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
                <DropdownMenuLabel className="px-2 pb-1 pt-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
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
                <DropdownMenuLabel className="px-2 pb-1 pt-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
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
                    className="h-10 whitespace-nowrap px-3 text-xs font-bold shadow-sm sm:px-4 sm:text-sm"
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
                    className={`h-10 whitespace-nowrap px-3 text-xs font-bold shadow-sm sm:px-4 sm:text-sm ${ctxReady ? "" : "invisible"}`}
                  >
                    <Link to="/join" tabIndex={ctxReady ? undefined : -1}>
                      {t("header.getEarlyAccess")}
                    </Link>
                  </Button>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </header>
  );
}
