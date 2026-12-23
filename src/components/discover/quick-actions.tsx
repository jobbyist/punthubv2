import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  ClipboardCheck,
  Gamepad2,
  Gift,
  ListChecks,
  ListOrdered,
  Newspaper,
  Radio,
  ReceiptText,
  Swords,
  Target,
  Trophy,
  Users,
  ChevronUp,
  ChevronDown,
  Eye,
  EyeOff,
  RotateCcw,
  SlidersHorizontal,
  type LucideIcon,
} from "lucide-react";
import { useTranslation } from "react-i18next";

import { useSession } from "@/components/session";
import { BuilderDrawer } from "@/components/slips/betslip-builder";
import { Button } from "@/components/ui/button";
import { trackEvent } from "@/lib/analytics";

type Shortcut = { key: string; to?: string; icon: LucideIcon; action?: "builder" };

const SHORTCUTS: Shortcut[] = [
  { key: "slips", to: "/betslip-converter", icon: ReceiptText },
  { key: "rewards", to: "/rewards", icon: Gift },
  { key: "puntpicks", to: "/puntpicks", icon: Target },
  { key: "builder", icon: ListChecks, action: "builder" },
  { key: "practice", to: "/practice", icon: Gamepad2 },
  { key: "fixtures", to: "/fixtures", icon: CalendarDays },
  { key: "live", to: "/live-scores", icon: Radio },
  { key: "results", to: "/results", icon: ClipboardCheck },
  { key: "tables", to: "/tables", icon: ListOrdered },
  { key: "duels", to: "/duels", icon: Swords },
  { key: "leaderboards", to: "/leaderboards", icon: Trophy },
  { key: "discussions", to: "/forum", icon: Users },
  { key: "newsroom", to: "/newsroom", icon: Newspaper },
];
const DEFAULT_ORDER = SHORTCUTS.map((item) => item.key);
const DEFAULT_VISIBLE = ["slips", "rewards", "puntpicks", "builder", "practice"];
const DEFAULT_HIDDEN = DEFAULT_ORDER.filter((key) => !DEFAULT_VISIBLE.includes(key));
const shortcutByKey = new Map(SHORTCUTS.map((item) => [item.key, item]));

function preferenceKey(userId?: string) {
  return `puntr:discover-shortcuts:${userId ?? "guest"}`;
}

function readPreferences(key: string) {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || "null") as {
      version?: number;
      order?: unknown;
      hidden?: unknown;
    } | null;
    const savedOrder = Array.isArray(parsed?.order)
      ? parsed.order.filter((v): v is string => typeof v === "string" && shortcutByKey.has(v))
      : [];
    const order = [...new Set([...savedOrder, ...DEFAULT_ORDER])];
    const hidden =
      parsed?.version === 2 && Array.isArray(parsed.hidden)
        ? parsed.hidden.filter((v): v is string => typeof v === "string" && shortcutByKey.has(v))
        : DEFAULT_HIDDEN;
    return { order, hidden };
  } catch {
    return { order: DEFAULT_ORDER, hidden: DEFAULT_HIDDEN };
  }
}

/** All former Discover destinations plus the new member tools, with stable ordering and per-device customisation. */
export function QuickActions({ liveCount }: { liveCount: number }) {
  const { t } = useTranslation("predictions");
  const { user } = useSession();
  const [order, setOrder] = useState<string[]>(DEFAULT_ORDER);
  const [hidden, setHidden] = useState<string[]>(DEFAULT_HIDDEN);
  const [ready, setReady] = useState(false);
  const [builderOpen, setBuilderOpen] = useState(false);
  const key = preferenceKey(user?.id);

  useEffect(() => {
    const saved = readPreferences(key);
    setOrder(saved.order);
    setHidden(saved.hidden);
    setReady(true);
  }, [key]);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(key, JSON.stringify({ version: 2, order, hidden }));
    } catch {
      /* Private browsing: session-only customisation. */
    }
  }, [key, order, hidden, ready]);

  const visible = useMemo(
    () =>
      order
        .filter((id) => !hidden.includes(id))
        .map((id) => shortcutByKey.get(id))
        .filter((item): item is Shortcut => Boolean(item)),
    [order, hidden],
  );

  function move(id: string, direction: -1 | 1) {
    setOrder((current) => {
      const index = current.indexOf(id);
      const next = index + direction;
      if (index < 0 || next < 0 || next >= current.length) return current;
      const updated = [...current];
      [updated[index], updated[next]] = [updated[next]!, updated[index]!];
      return updated;
    });
  }

  function toggleHidden(id: string, isHidden: boolean) {
    trackEvent("discover_shortcut_visibility_changed", {
      action: isHidden ? "hidden" : "shown",
      feature: id,
    });
    setHidden((current) =>
      isHidden ? [...new Set([...current, id])] : current.filter((item) => item !== id),
    );
  }

  function reset() {
    trackEvent("discover_shortcuts_reset", { count: DEFAULT_VISIBLE.length });
    setOrder(DEFAULT_ORDER);
    setHidden(DEFAULT_HIDDEN);
  }

  return (
    <>
      <section className="mb-8" aria-label={t("hub.navLabel")}>
        <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
          {visible.map(({ key: id, to, icon: Icon, action }) => (
            <li key={id}>
              {action === "builder" ? (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    trackEvent("discover_shortcut_clicked", { feature: id });
                    setBuilderOpen(true);
                  }}
                  className="group relative flex h-full min-h-[76px] w-full items-center justify-start gap-3 overflow-hidden rounded-xl border border-border bg-card p-3 text-left transition-colors hover:border-primary/50 hover:bg-card sm:p-4"
                >
                  <ShortcutIcon Icon={Icon} />
                  <ShortcutCopy
                    title={t(`discover.tiles.${id}.title`)}
                    body={t(`discover.tiles.${id}.body`)}
                  />
                </Button>
              ) : (
                <Link
                  to={to as never}
                  onClick={() => trackEvent("discover_shortcut_clicked", { feature: id })}
                  className="group relative flex min-h-[76px] h-full items-center gap-3 overflow-hidden rounded-xl border border-border bg-card p-3 transition-colors hover:border-primary/50 active:scale-[0.98] sm:p-4"
                >
                  <ShortcutIcon Icon={Icon} liveCount={id === "live" ? liveCount : 0} />
                  <ShortcutCopy
                    title={t(`discover.tiles.${id}.title`)}
                    body={t(`discover.tiles.${id}.body`)}
                  />
                </Link>
              )}
            </li>
          ))}
        </ul>
        {visible.length === 0 && (
          <div className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
            All shortcuts are hidden.{" "}
            <button type="button" className="font-semibold text-primary underline" onClick={reset}>
              Restore defaults
            </button>
          </div>
        )}
        <details className="group mt-3 rounded-xl border border-border bg-card/60">
          <summary
            onClick={() =>
              trackEvent("discover_shortcut_customizer_opened", { count: visible.length })
            }
            className="flex cursor-pointer list-none items-center gap-2 px-3 py-2.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
          >
            <SlidersHorizontal className="size-3.5" /> {t("discover.shortcutSettings.manage")}
            <span className="ml-auto">
              {t("discover.shortcutSettings.count", { count: visible.length })}
            </span>
          </summary>
          <div className="border-t border-border p-3">
            <p className="mb-3 text-xs text-muted-foreground">
              {t("discover.shortcutSettings.help")}
            </p>
            <ul className="space-y-2">
              {order.map((id, index) => {
                const item = shortcutByKey.get(id)!;
                const Icon = item.icon;
                const isHidden = hidden.includes(id);
                return (
                  <li
                    key={id}
                    className="flex items-center gap-2 rounded-lg border border-border p-2"
                  >
                    <Icon className="size-4 shrink-0 text-primary" />
                    <span
                      className={`min-w-0 flex-1 truncate text-sm font-medium ${isHidden ? "text-muted-foreground line-through" : ""}`}
                    >
                      {t(`discover.tiles.${id}.title`)}
                    </span>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      disabled={index === 0}
                      aria-label={t("discover.shortcutSettings.moveUp")}
                      onClick={() => move(id, -1)}
                    >
                      <ChevronUp className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      disabled={index === order.length - 1}
                      aria-label={t("discover.shortcutSettings.moveDown")}
                      onClick={() => move(id, 1)}
                    >
                      <ChevronDown className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label={
                        isHidden
                          ? t("discover.shortcutSettings.show")
                          : t("discover.shortcutSettings.hide")
                      }
                      onClick={() => toggleHidden(id, !isHidden)}
                    >
                      {isHidden ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
                    </Button>
                  </li>
                );
              })}
            </ul>
            <div className="mt-3 flex justify-end">
              <Button type="button" size="sm" variant="outline" onClick={reset}>
                <RotateCcw className="mr-1.5 size-3.5" />
                {t("discover.shortcutSettings.reset")}
              </Button>
            </div>
          </div>
        </details>
      </section>
      {builderOpen && <BuilderDrawer open={builderOpen} onOpenChange={setBuilderOpen} />}
    </>
  );
}

function ShortcutIcon({ Icon, liveCount = 0 }: { Icon: LucideIcon; liveCount?: number }) {
  return (
    <span className="relative grid size-10 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary transition-transform group-hover:-rotate-3">
      <Icon className="size-5" aria-hidden />
      {liveCount > 0 && (
        <span className="absolute -right-1 -top-1 grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground tnum">
          {liveCount}
        </span>
      )}
    </span>
  );
}

function ShortcutCopy({ title, body }: { title: string; body: string }) {
  return (
    <span className="min-w-0">
      <span className="block truncate font-display text-sm font-bold">{title}</span>
      <span className="line-clamp-2 block text-xs leading-snug text-muted-foreground">{body}</span>
    </span>
  );
}
