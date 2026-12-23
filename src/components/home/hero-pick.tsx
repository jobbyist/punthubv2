import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { TeamLogo } from "@/components/team-logo";
import { Button } from "@/components/ui/button";
import { useNow } from "@/hooks/use-now";
import { trackEvent } from "@/lib/analytics";
import { CONSENT_BANNER_ATTR } from "@/lib/consent";
import type { UpcomingFixture } from "@/lib/fixtures";
import { formatShortDay, formatTime } from "@/lib/format";
import {
  draftFor,
  OUTCOMES,
  pendingPicks,
  rememberPendingPicks,
  toggleDraft,
  type Outcome,
  type PickDraft,
} from "@/lib/quick-picks";
import { cn } from "@/lib/utils";

/**
 * Guest hero: a real upcoming match to call before signing up. The pick waits on this device (see `/cookies`) and the
 * new member locks it at the end of sign-up. Nothing is posted or sent from here.
 */
export function HeroPick({ fixtures }: { fixtures: UpcomingFixture[] }) {
  const { t } = useTranslation("match");
  const { t: th } = useTranslation("home");
  const navigate = useNavigate();
  const now = useNow(60_000);
  const [index, setIndex] = useState(0);
  const [drafts, setDrafts] = useState<PickDraft[]>([]);
  useEffect(() => setDrafts(pendingPicks()), []);
  const saveRef = useRef<HTMLButtonElement>(null);
  const tapped = useRef(false);
  // On a small phone the privacy bar or the dock can cover the Save button that just appeared: bring it into view.
  useEffect(() => {
    if (!tapped.current || !saveRef.current) return;
    tapped.current = false;
    const covered = document.documentElement.hasAttribute(CONSENT_BANNER_ATTR) ? 230 : 130;
    if (saveRef.current.getBoundingClientRect().bottom <= window.innerHeight - covered) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    saveRef.current.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
  }, [drafts]);

  const open = now ? fixtures.filter((f) => Date.parse(f.kickoff_at) > now.getTime()) : fixtures;
  const f = open[index] ?? open[0];
  if (!f)
    return (
      <div className="card-surface p-6 text-center">
        <p className="font-display text-xl font-extrabold">{th("heroPick.emptyTitle")}</p>
        <p className="mt-2 text-sm text-muted-foreground">{th("heroPick.emptyBody")}</p>
        <Button asChild className="mt-4 h-12 rounded-xl px-6">
          <Link to="/join">{th("hero.cta.join")}</Link>
        </Button>
      </div>
    );

  const picked = drafts.find((d) => d.fixtureId === f.id)?.selection;
  const others = drafts.length - (picked ? 1 : 0);
  const name = (o: Outcome) => (o === "draw" ? t("selection.draw") : f[o]);
  const tap = (o: Outcome) => {
    const next = toggleDraft(drafts, draftFor(f, o));
    tapped.current = true;
    setDrafts(next);
    rememberPendingPicks(next);
    trackEvent("quick_pick_tapped", { surface: "home_hero", authenticated: false });
  };

  return (
    <section
      aria-label={th("heroPick.label")}
      className="overflow-hidden rounded-3xl border border-border bg-card shadow-lift"
    >
      {open.length > 1 && (
        <div className="grid grid-flow-col auto-cols-fr gap-2 px-4 pt-4" role="group">
          {open.map((x) => (
            <button
              key={x.id}
              type="button"
              aria-pressed={x.id === f.id}
              onClick={() => setIndex(open.indexOf(x))}
              className={cn(
                "min-h-11 min-w-0 rounded-xl border px-2 py-1.5 text-xs font-semibold leading-tight transition-colors sm:text-[13px]",
                x.id === f.id
                  ? "border-foreground bg-foreground text-background"
                  : "border-border hover:border-primary/50",
              )}
            >
              {x.home} v {x.away}
            </button>
          ))}
        </div>
      )}
      <div className="flex items-center justify-between gap-3 px-4 pt-4 text-sm sm:px-5">
        <span className="min-w-0 truncate font-semibold">{f.competition}</span>
        <span className="shrink-0 text-muted-foreground tnum">
          {formatShortDay(f.kickoff_at)}, {formatTime(f.kickoff_at)}
        </span>
      </div>
      <div
        role="group"
        aria-label={`${f.home} v ${f.away}`}
        className="grid grid-cols-3 gap-2 p-4 sm:gap-3 sm:p-5"
      >
        {OUTCOMES.map((o) => (
          <button
            key={o}
            type="button"
            aria-pressed={picked === o}
            onClick={() => tap(o)}
            className={cn(
              "flex min-h-24 min-w-0 flex-col items-center justify-center gap-2.5 rounded-2xl border-2 px-1.5 py-3 text-center transition-colors sm:min-h-36",
              picked === o
                ? "border-primary bg-primary-soft"
                : "border-border bg-background hover:border-primary/50",
            )}
          >
            {o === "draw" ? (
              <span
                className="grid size-11 place-items-center rounded-full bg-muted font-display text-base font-extrabold sm:size-14"
                aria-hidden
              >
                X
              </span>
            ) : (
              <TeamLogo team={f[o]} sport={f.sport} size="lg" className="size-11 sm:size-14" />
            )}
            <span className="max-w-full text-sm font-bold leading-tight sm:text-base">
              {name(o)}
            </span>
          </button>
        ))}
      </div>
      {drafts.length > 0 ? (
        <div className="bg-[#0c100d] p-4 text-white sm:p-5">
          <div className="flex items-baseline justify-between gap-3" aria-live="polite">
            <p className="min-w-0 font-display text-lg font-extrabold leading-tight sm:text-xl">
              {picked
                ? picked === "draw"
                  ? t("selection.draw")
                  : t("share.toWin", { team: f[picked] })
                : t("quick.ready", { count: drafts.length })}
            </p>
            <span className="shrink-0 text-[13px] text-white/75">
              {picked && others > 0
                ? th("heroPick.more", { count: others })
                : th("heroPick.notSaved")}
            </span>
          </div>
          <button
            ref={saveRef}
            type="button"
            onClick={() => {
              trackEvent("home_hero_primary_cta_clicked", {
                authenticated: false,
                destination: "save_pick",
              });
              void navigate({ to: "/join", search: { mode: "create" } });
            }}
            className="mt-3 inline-flex h-13 min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#4ADE80] text-base font-bold text-[#06240f] transition-colors hover:bg-[#86efac] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            {t("quick.save", { count: drafts.length })}{" "}
            <ArrowRight className="size-4" aria-hidden />
          </button>
        </div>
      ) : (
        <p className="border-t border-border bg-surface px-4 py-3.5 text-sm text-muted-foreground sm:px-5">
          {th("heroPick.hint")}
        </p>
      )}
    </section>
  );
}
