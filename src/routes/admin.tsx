import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandShortcut } from "@/components/ui/command";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { RequireMember } from "@/components/account-gate";
import { useSession } from "@/components/session";
import { NotificationBanner } from "@/components/admin/launch-panel";
import { ADMIN_NAVIGATION, getAdminLegacyRoute, isAdminNavigationPath } from "@/lib/admin-navigation";
import { cn } from "@/lib/utils";
import { Command as CommandIcon, ExternalLink, Menu, PanelLeftClose, PanelLeftOpen, Search, ShieldCheck } from "lucide-react";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [{ title: "Admin 2.0 | Puntr" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  component: AdminLayout,
});

/** Shared admin shell. All privileged server functions and RLS policies remain the security boundary. */
function AdminLayout() {
  const { t } = useTranslation("admin");
  const { isAdmin } = useSession();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const [commandOpen, setCommandOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const openLegacyTab = (tab: string) => {
    window.location.assign(getAdminLegacyRoute(tab));
  };

  const active = ADMIN_NAVIGATION.find((item) => isAdminNavigationPath(pathname, item.to));

  const navigation = (mobile = false) => (
    <nav aria-label="Admin workspaces" className="flex flex-col gap-1">
      {ADMIN_NAVIGATION.map((item) => {
        const Icon = item.icon;
        const selected = isAdminNavigationPath(pathname, item.to);
        return (
          <Link
            key={item.to}
            to={item.to}
            onClick={() => { if (mobile) setMobileOpen(false); }}
            aria-current={selected ? "page" : undefined}
            title={collapsed && !mobile ? item.label : undefined}
            className={cn(
              "group flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition duration-200",
              selected
                ? "border border-primary/20 bg-primary/10 text-primary shadow-[inset_2px_0_0_hsl(var(--primary))]"
                : "border border-transparent text-muted-foreground hover:bg-muted/70 hover:text-foreground",
              collapsed && !mobile && "justify-center px-2",
            )}
          >
            <Icon className={cn("size-[18px] shrink-0", selected && "text-primary")} />
            {(!collapsed || mobile) ? <span className="min-w-0 flex-1 truncate">{item.label}</span> : <span className="sr-only">{item.label}</span>}
            {(!collapsed || mobile) && selected && <span className="size-1.5 rounded-full bg-primary" />}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <RequireMember>
      {() => (
        pathname === "/admin/founding-hq" ? (
          <Outlet />
        ) : !isAdmin ? (
          <div className="mx-auto max-w-3xl px-4 py-16">
            <div className="rounded-2xl border border-border bg-card p-8 text-center">
              <ShieldCheck className="mx-auto size-9 text-muted-foreground" />
              <h1 className="mt-4 text-xl font-bold">Admin access required</h1>
              <p className="mt-2 text-sm text-muted-foreground">{t("forbidden")}</p>
            </div>
          </div>
        ) : (
          <div className="min-h-[calc(100dvh-5rem)] bg-background">
            <div className="mx-auto flex w-full max-w-[1720px] gap-0 px-0 md:px-4 lg:px-6">
              <aside className={cn("sticky top-16 hidden h-[calc(100dvh-4rem)] shrink-0 flex-col border-r border-border/70 bg-card/35 py-5 transition-[width] duration-200 md:flex", collapsed ? "w-[76px] px-3" : "w-[264px] px-4")}>
                <div className={cn("mb-7 flex items-center gap-3 px-2", collapsed && "justify-center px-0")}>
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-lg shadow-primary/20"><ShieldCheck className="size-5" /></span>
                  {!collapsed && <div className="min-w-0"><p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-primary">PUNTR</p><p className="text-sm font-bold tracking-tight">Admin 2.0</p><p className="text-[10px] text-muted-foreground">Control centre</p></div>}
                </div>
                {!collapsed && <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Workspaces</p>}
                {navigation()}
                <div className="mt-auto space-y-2 border-t border-border/70 pt-4">
                  <Link to="/admin/founding-hq" className={cn("flex min-h-10 items-center gap-3 rounded-lg px-3 text-xs font-semibold text-muted-foreground transition hover:bg-muted hover:text-foreground", collapsed && "justify-center px-0")} title={collapsed ? "Founding HQ" : undefined}>
                    <ExternalLink className="size-4 shrink-0" />{!collapsed && "Founding HQ"}
                  </Link>
                  <Link to="/dev" className={cn("flex min-h-10 items-center gap-3 rounded-lg px-3 text-xs font-semibold text-muted-foreground transition hover:bg-muted hover:text-foreground", collapsed && "justify-center px-0")} title={collapsed ? "Dev workspace" : undefined}>
                    <CommandIcon className="size-4 shrink-0" />{!collapsed && "Dev workspace"}
                  </Link>
                  <Button variant="ghost" size="sm" className="w-full justify-start text-muted-foreground" onClick={() => setCollapsed((value) => !value)}>
                    {collapsed ? <PanelLeftOpen className="size-4" /> : <><PanelLeftClose className="size-4" />Collapse sidebar</>}
                  </Button>
                </div>
              </aside>

              <div className="min-w-0 flex-1">
                <header className="sticky top-16 z-30 flex min-h-[68px] items-center justify-between gap-3 border-b border-border/70 bg-background/90 px-4 backdrop-blur-xl sm:px-6">
                  <div className="flex min-w-0 items-center gap-3">
                    <Button variant="outline" size="icon" className="md:hidden" aria-label="Open admin navigation" onClick={() => setMobileOpen(true)}><Menu className="size-4" /></Button>
                    <div className="min-w-0">
                      <p className="hidden text-[9px] font-bold uppercase tracking-[0.2em] text-muted-foreground sm:block"><Link to="/admin/" className="hover:text-primary">ADMIN</Link> / ADMIN 2.0</p>
                      <p className="truncate text-sm font-semibold tracking-tight">{active?.label ?? "Admin workspace"}</p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Button variant="outline" size="sm" className="gap-2" onClick={() => setCommandOpen(true)}><Search className="size-4" /><span className="hidden sm:inline">Search workspace</span><kbd className="hidden rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground sm:inline">⌘K</kbd></Button>
                  </div>
                </header>

                <div className="px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
                  <NotificationBanner onOpenAudience={() => openLegacyTab("waitlist")} onOpenTab={openLegacyTab} />
                  <div className="mt-5 min-w-0"><Outlet /></div>
                </div>
              </div>
            </div>

            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetContent side="left" className="w-[min(88vw,340px)] border-r border-border bg-background p-4">
                <SheetHeader className="mb-6 text-left">
                  <SheetTitle className="flex items-center gap-3"><span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground"><ShieldCheck className="size-5" /></span> Puntr Admin 2.0</SheetTitle>
                  <SheetDescription>Choose an admin workspace.</SheetDescription>
                </SheetHeader>
                {navigation(true)}
                <div className="mt-6 border-t border-border pt-4"><Link to="/admin/founding-hq" onClick={() => setMobileOpen(false)} className="text-sm font-medium text-muted-foreground">Founding HQ ↗</Link></div>
              </SheetContent>
            </Sheet>

            <CommandDialog open={commandOpen} onOpenChange={setCommandOpen}>
              <Command>
                <CommandInput placeholder="Search workspaces and tools..." />
                <CommandList>
                  <CommandEmpty>No matching workspace found.</CommandEmpty>
                  <CommandGroup heading="Workspaces">
                    {ADMIN_NAVIGATION.map((item) => {
                      const Icon = item.icon;
                      return (
                        <CommandItem key={item.to} value={[item.label, item.description, ...item.keywords].join(" ")} onSelect={() => { setCommandOpen(false); window.location.assign(item.to); }}>
                          <Icon className="size-4 text-muted-foreground" />
                          <span>{item.label}</span>
                          <CommandShortcut>Open</CommandShortcut>
                        </CommandItem>
                      );
                    })}
                  </CommandGroup>
                </CommandList>
              </Command>
            </CommandDialog>
          </div>
        )
      )}
    </RequireMember>
  );
}
