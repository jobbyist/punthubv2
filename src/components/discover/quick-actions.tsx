import { Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  CalendarDays,
  ClipboardCheck,
  Gamepad2,
  Gift,
  ListChecks,
  ListOrdered,
  Newspaper,
  Radio,
  Target,
  ReceiptText,
  Swords,
  Trophy,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useTranslation } from "react-i18next";

import { BuilderDrawer } from "@/components/slips/betslip-builder";
import { Button } from "@/components/ui/button";

type Tile = { key: string; to?: string; icon: LucideIcon; action?: "builder" };

const SHORTCUTS: Tile[] = [
  { key: "slips", to: "/slips", icon: ReceiptText },
  { key: "rewards", to: "/rewards", icon: Gift },
  { key: "puntpicks", to: "/puntpicks", icon: Target },
  { key: "builder", icon: ListChecks, action: "builder" },
  { key: "practice", to: "/practice", icon: Gamepad2 },
];

/** Stable PWA shortcuts: same order for guests and members; Builder opens without leaving Discover. */
export function QuickActions({ liveCount }: { liveCount: number }) {
  const { t } = useTranslation("predictions");
  const [builderOpen, setBuilderOpen] = useState(false);
  return (
    <>
      <nav aria-label={t("hub.navLabel")} className="mb-8">
        <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {SHORTCUTS.map(({ key, to, icon: Icon, action }) => (
            <li key={key}>
              {action === "builder" ? (
                <Button type="button" variant="ghost" onClick={() => setBuilderOpen(true)}
                  className="group relative flex h-full min-h-[76px] w-full items-center justify-start gap-3 overflow-hidden rounded-xl border border-border bg-card p-3 text-left transition-colors hover:border-primary/50 hover:bg-card sm:p-4">
                  <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary"><Icon className="size-5" aria-hidden /></span>
                  <span className="min-w-0"><span className="block truncate font-display text-sm font-bold">{t("discover.tiles.builder.title")}</span><span className="line-clamp-2 block text-xs leading-snug text-muted-foreground">{t("discover.tiles.builder.body")}</span></span>
                </Button>
              ) : (
                <Link to={to as never} className="group relative flex min-h-[76px] h-full items-center gap-3 overflow-hidden rounded-xl border border-border bg-card p-3 transition-colors hover:border-primary/50 active:scale-[0.98] sm:p-4">
                  <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary transition-transform group-hover:-rotate-3"><Icon className="size-5" aria-hidden />{key === "live" && liveCount > 0 && <span className="absolute -right-1 -top-1 grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground tnum">{liveCount}</span>}</span>
                  <span className="min-w-0"><span className="block truncate font-display text-sm font-bold">{t(`discover.tiles.${key}.title`)}</span><span className="line-clamp-2 block text-xs leading-snug text-muted-foreground">{t(`discover.tiles.${key}.body`)}</span></span>
                </Link>
              )}
            </li>
          ))}
        </ul>
      </nav>
      <BuilderDrawer open={builderOpen} onOpenChange={setBuilderOpen} />
    </>
  );
}
