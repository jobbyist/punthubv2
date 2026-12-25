import { createFileRoute } from "@tanstack/react-router";
import { Lock } from "lucide-react";
import { useContext } from "react";
import { useTranslation } from "react-i18next";

import { ArenaFailed, ArenaLoading } from "@/components/fantasy-arena/arena-parts";
import { ArenaSports } from "@/components/fantasy-arena/arena-sport";
import { arenaRpc } from "@/lib/fantasy-access";
import { ARENA_BADGES, useArena, type MyBadges } from "@/lib/fantasy-arena";
import { ARENA_SPORTS } from "@/lib/fantasy-rules";
import { formatDate, points } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/fantasy-arena/play/badges")({ component: BadgesPage });

function BadgesPage() {
  const { t } = useTranslation("fantasy-arena");
  const everySport = useContext(ArenaSports).length === ARENA_SPORTS.length;
  const { data, failed, reload } = useArena(
    () => arenaRpc<MyBadges>("fantasy_my_badges"),
    "badges",
  );
  if (failed) return <ArenaFailed onRetry={reload} />;
  if (!data) return <ArenaLoading />;
  const count = Object.keys(data.earned).length;
  return (
    <div className="space-y-5">
      <header className="flex items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[28px] font-black tracking-[-0.03em]">
            {t("badges.title")}
          </h1>
          <p className="text-[15px] text-muted-foreground">{t("badges.lead")}</p>
        </div>
        <p className="shrink-0 text-right leading-none">
          <span className="block font-display text-4xl font-black text-primary tnum">
            {count}
            <span className="text-xl text-muted-foreground">/{ARENA_BADGES.length}</span>
          </span>
          <span className="text-[13px] text-muted-foreground">{t("badges.count")}</span>
        </p>
      </header>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {ARENA_BADGES.map((b) => {
          const at = data.earned[b.key];
          const target = "target" in b ? b.target : null;
          return (
            <li
              key={b.key}
              className={cn(
                "flex flex-col items-center gap-2 rounded-3xl bg-card p-4 text-center",
                at && "ring-2 ring-primary/60",
              )}
            >
              <span className="relative">
                <img
                  src={`/fantasy/badge-${b.key.replaceAll("_", "-")}.webp`}
                  alt=""
                  width={188}
                  height={184}
                  loading="lazy"
                  className={cn(
                    "h-auto w-[112px] rounded-2xl",
                    at ? "arena-in" : "opacity-45 grayscale",
                  )}
                />
                {!at && (
                  <span className="absolute inset-0 grid place-items-center" aria-hidden="true">
                    <span className="grid size-9 place-items-center rounded-full bg-background/85">
                      <Lock className="size-4" />
                    </span>
                  </span>
                )}
              </span>
              <h2 className="font-display text-[15px] font-extrabold">
                {t(`badges.name.${b.key}`)}
              </h2>
              <p className="text-[13px] leading-snug text-muted-foreground">
                {t(`badges.how.${b.key}`)}
              </p>
              <p
                className={cn(
                  "mt-auto text-xs font-semibold",
                  at ? "text-primary" : "text-muted-foreground",
                )}
              >
                {at
                  ? t("badges.earned", { date: formatDate(at) })
                  : "allSports" in b && !everySport
                    ? t("badges.later")
                    : target
                      ? t("badges.progress", {
                          now: points(Math.min(data.total, target)),
                          target: points(target),
                        })
                      : t("badges.notYet")}
              </p>
            </li>
          );
        })}
      </ul>
      <p className="text-sm text-muted-foreground">{t("badges.note")}</p>
    </div>
  );
}
