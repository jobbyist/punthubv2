import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Check } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { PickReview } from "@/components/picks/pick-review";
import { useSession } from "@/components/session";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { supabase } from "@/integrations/supabase/client";
import { trackEvent } from "@/lib/analytics";
import type { UpcomingFixture } from "@/lib/fixtures";
import { formatShortDay, formatTime, saDayKey } from "@/lib/format";
import { isPslCompetition } from "@/lib/psl/flags";
import {
  draftFor,
  openFixtures,
  OUTCOMES,
  pendingPicks,
  rememberPendingPicks,
  toggleDraft,
  WEEKLY_GOAL,
  weekStart,
  type Outcome,
  type PickDraft,
} from "@/lib/quick-picks";
import { cn } from "@/lib/utils";

const DAYS = 3;
const PER_DAY = 5;

/** PSL first, then the matches worth the most PuntPoints (set by popularity), then kick-off. */
function byInterest(a: UpcomingFixture, b: UpcomingFixture): number {
  const rank = (f: UpcomingFixture) => (isPslCompetition(f.competition) ? 0 : 1);
  return (
    rank(a) - rank(b) ||
    (b.pick_points ?? 0) - (a.pick_points ?? 0) ||
    Date.parse(a.kickoff_at) - Date.parse(b.kickoff_at)
  );
}

/**
 * Quick picks at the top of the Matchday Hub: one tap per match, a bar that counts towards the weekly three, then a
 * review sheet. Guests can pick too; their picks wait on the device and are locked after sign-up.
 */
export function QuickPicks({
  fixtures,
  now,
  className,
}: {
  fixtures: UpcomingFixture[];
  now: Date | null;
  className?: string;
}) {
  const { t } = useTranslation("match");
  const { user, profile, loading } = useSession();
  const navigate = useNavigate();
  const [drafts, setDrafts] = useState<PickDraft[]>([]);
  const [day, setDay] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [posted, setPosted] = useState<Record<string, string>>({});
  const [weekCount, setWeekCount] = useState<number | null>(null);
  const [version, setVersion] = useState(0);

  // Picks tapped earlier on this device (homepage, or before signing in) are still selected here.
  useEffect(() => setDrafts(pendingPicks()), []);
  const update = (next: PickDraft[]) => {
    setDrafts(next);
    rememberPendingPicks(next);
  };

  const days = useMemo(() => {
    if (!now) return [];
    const map = new Map<string, UpcomingFixture[]>();
    for (const f of openFixtures(fixtures, now)) {
      const k = saDayKey(f.kickoff_at);
      map.set(k, [...(map.get(k) ?? []), f]);
    }
    return [...map.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(0, DAYS)
      .map(([k, rows]) => ({
        key: k,
        rows: [...rows]
          .sort(byInterest)
          .slice(0, PER_DAY)
          .sort((a, b) => Date.parse(a.kickoff_at) - Date.parse(b.kickoff_at)),
      }));
  }, [fixtures, now]);
  const active = days.find((d) => d.key === day) ?? days[0];

  useEffect(() => {
    const bump = () => setVersion((v) => v + 1);
    window.addEventListener("puntr:pick-posted", bump);
    return () => window.removeEventListener("puntr:pick-posted", bump);
  }, []);

  const shownIds = days.flatMap((d) => d.rows.map((f) => f.id)).join(",");
  const userId = user?.id;
  useEffect(() => {
    if (!userId || !shownIds) {
      setPosted({});
      setWeekCount(null);
      return;
    }
    let live = true;
    void Promise.all([
      supabase
        .from("predictions")
        .select("fixture_id, selection")
        .eq("user_id", userId)
        .eq("market", "1X2")
        .in("fixture_id", shownIds.split(",")),
      supabase
        .from("predictions")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .gte("created_at", weekStart(new Date()).toISOString()),
    ]).then(([own, week]) => {
      if (!live) return;
      setPosted(
        Object.fromEntries((own.data ?? []).map((p) => [String(p.fixture_id), p.selection])),
      );
      setWeekCount(week.error ? null : (week.count ?? 0));
    });
    return () => {
      live = false;
    };
  }, [userId, shownIds, version]);

  if (!active) return null;

  const member = Boolean(user && profile);
  const selected = drafts.filter((d) => !posted[d.fixtureId]);
  const total = selected.length + (weekCount ?? 0);
  const left = Math.max(0, WEEKLY_GOAL - total);

  const next = () => {
    trackEvent("quick_picks_review_opened", { count: selected.length, authenticated: member });
    if (member) {
      setOpen(true);
      return;
    }
    rememberPendingPicks(selected);
    void navigate({ to: "/join", search: { mode: "create" } });
  };

  return (
    <section
      id="quick-picks"
      aria-labelledby="quick-picks-title"
      className={cn("scroll-mt-24", className)}
    >
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <div>
          <h2 id="quick-picks-title" className="text-2xl sm:text-3xl">
            {t("quick.title")}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">{t("quick.sub")}</p>
        </div>
        <Link
          to="/fixtures"
          className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary hover:underline"
        >
          {t("quick.all")} <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      </div>

      {days.length > 1 && (
        <div className="mt-3 flex gap-2" role="group" aria-label={t("quick.days")}>
          {days.map((d) => (
            <button
              key={d.key}
              type="button"
              aria-pressed={d.key === active.key}
              onClick={() => setDay(d.key)}
              className={cn(
                "h-11 rounded-full border px-4 text-sm font-semibold transition-colors",
                d.key === active.key
                  ? "border-foreground bg-foreground text-background"
                  : "border-border bg-card text-foreground hover:border-primary/50",
              )}
            >
              {formatShortDay(d.rows[0]!.kickoff_at)}
            </button>
          ))}
        </div>
      )}

      <ul className="mt-4 grid gap-3 lg:grid-cols-2">
        {active.rows.map((f) => {
          const mine = posted[f.id] as Outcome | undefined;
          const draft = drafts.find((d) => d.fixtureId === f.id)?.selection;
          const name = (o: Outcome) => (o === "draw" ? t("selection.draw") : f[o]);
          return (
            <li key={f.id} className="rounded-2xl border border-border bg-card p-3">
              <div className="flex items-center justify-between gap-3 px-1 text-[13px]">
                <span className="min-w-0 truncate text-muted-foreground">
                  {f.competition}, <span className="tnum">{formatTime(f.kickoff_at)}</span>
                </span>
                <Link
                  to="/match/$fixtureId"
                  params={{ fixtureId: f.id }}
                  className="inline-flex min-h-11 shrink-0 items-center font-semibold text-primary hover:underline"
                >
                  {t("quick.insight")}
                </Link>
              </div>
              {mine ? (
                <p className="flex min-h-14 items-center gap-2 rounded-xl bg-primary-soft px-4 text-sm font-semibold text-accent-foreground">
                  <Check className="size-4 shrink-0" aria-hidden />
                  <span className="min-w-0">
                    {t("quick.locked", { pick: name(mine), match: `${f.home} v ${f.away}` })}
                  </span>
                </p>
              ) : (
                <div
                  role="group"
                  aria-label={`${f.home} v ${f.away}`}
                  className="grid grid-cols-[minmax(0,1fr)_4.25rem_minmax(0,1fr)] gap-2"
                >
                  {OUTCOMES.map((o) => (
                    <button
                      key={o}
                      type="button"
                      aria-pressed={draft === o}
                      onClick={() => {
                        trackEvent("quick_pick_tapped", {
                          surface: "matchday_hub",
                          authenticated: member,
                        });
                        update(toggleDraft(drafts, draftFor(f, o)));
                      }}
                      className={cn(
                        "min-h-14 rounded-xl border-2 px-2 py-2 text-[15px] font-bold leading-tight transition-colors",
                        draft === o
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-background hover:border-primary/50",
                      )}
                    >
                      {name(o)}
                    </button>
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {selected.length > 0 && !loading && (
        <div
          className={cn(
            "sticky z-20 mt-4 flex items-center justify-between gap-4 rounded-2xl bg-[#0c100d] p-3 pl-4 text-white shadow-lift lg:bottom-4",
            // Clears the mobile dock, which carries an extra "Join free" row for guests.
            user
              ? "bottom-[calc(6rem+env(safe-area-inset-bottom))]"
              : "bottom-[calc(8.75rem+env(safe-area-inset-bottom))]",
          )}
        >
          <div className="min-w-0" aria-live="polite">
            <p className="font-display text-base font-extrabold leading-tight sm:text-lg">
              {t("quick.ready", { count: selected.length })}
            </p>
            <p className="mt-0.5 text-xs leading-snug text-white/75 sm:text-[13px]">
              {left > 0 ? t("quick.weekLeft", { count: left }) : t("quick.weekDone")}
            </p>
            <span className="mt-2 flex gap-1" aria-hidden>
              {Array.from({ length: WEEKLY_GOAL }, (_, i) => (
                <span
                  key={i}
                  className={cn(
                    "h-1.5 w-7 rounded-full",
                    i < total ? "bg-[#4ADE80]" : "bg-white/25",
                  )}
                />
              ))}
            </span>
          </div>
          <button
            type="button"
            onClick={next}
            className="min-h-12 shrink-0 rounded-xl bg-[#4ADE80] px-5 text-[15px] font-bold text-[#06240f] transition-colors hover:bg-[#86efac] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            {member
              ? t("quick.review.open", { count: selected.length })
              : t("quick.save", { count: selected.length })}
          </button>
        </div>
      )}

      <Drawer open={open && selected.length > 0} onOpenChange={setOpen}>
        <DrawerContent className="z-[70] mx-auto max-h-[88dvh] w-full max-w-xl rounded-t-[1.75rem]">
          <DrawerHeader className="px-5 pb-2 pt-5 text-left">
            <DrawerTitle className="font-display text-2xl font-extrabold">
              {t("quick.review.title", { count: selected.length })}
            </DrawerTitle>
            <DrawerDescription>{t("quick.review.body")}</DrawerDescription>
          </DrawerHeader>
          <div className="overflow-y-auto px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
            <PickReview
              drafts={selected}
              onChange={update}
              onDone={(count) => {
                setOpen(false);
                toast.success(t("quick.done", { count }));
              }}
            />
          </div>
        </DrawerContent>
      </Drawer>
    </section>
  );
}
