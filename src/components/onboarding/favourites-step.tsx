import { ArrowRight, Check } from "lucide-react";
import { motion, MotionConfig } from "motion/react";
import { useEffect, useId, useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { CompetitionBadge } from "@/components/match/competition-badge";
import { TeamLogo } from "@/components/team-logo";
import { ActionDock } from "@/components/onboarding/action-dock";
import { StepHeader } from "@/components/onboarding/join-progress";
import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { trackEvent } from "@/lib/analytics";
import { badgeKey } from "@/lib/badges/resolve";
import { bookmakerBySlug } from "@/lib/bookmaker-directory";
import { triggerSuccessFeedback } from "@/lib/interaction-feedback";
import { leagueLogoFor, useLeagueLogos } from "@/lib/badges/league-logo-store";
import { competitionMeta } from "@/lib/match/competition-meta";
import { FEATURED_BOOKMAKERS, FEATURED_TEAMS } from "@/lib/onboarding-picks";
import {
  FAVOURITE_SPORTS,
  favouriteSportLabel,
  MAX_FAVOURITES,
  saveFavourites,
} from "@/lib/preferences";
import { savePreferredBookmaker } from "@/lib/preferred-bookmaker";
import { coveredSoccerCompetitions } from "@/lib/sports/coverage";
import { fetchDirectory, type DirectoryTeam } from "@/lib/teams/directory";
import { setTeamFollow } from "@/lib/teams/follows";
import { cn } from "@/lib/utils";

const TEAM_LIMIT = 12;

const SPORT_EMOJI: Record<(typeof FAVOURITE_SPORTS)[number], string> = {
  soccer: "⚽",
  rugby: "🏉",
  basketball: "🏀",
  tennis: "🎾",
  cricket: "🏏",
  combat: "🥊",
  athletics: "🏃",
  "horse-racing": "🏇",
};

/** The whole league logo on a white circle (never cropped), or the monogram when there is no logo. */
function CompetitionIcon({ name }: { name: string }) {
  const meta = competitionMeta(name);
  const logo = leagueLogoFor(useLeagueLogos(), meta.key, meta.logo);
  if (!logo) return <CompetitionBadge name={name} showName={false} />;
  return (
    <span className="flex size-8 items-center justify-center overflow-hidden rounded-full bg-white ring-1 ring-border">
      <img src={logo} alt="" loading="lazy" className="size-6 object-contain" />
    </span>
  );
}

/** A selectable card on a swipeable rail. It springs when pressed and the tick pops in. */
function Pick({
  on,
  label,
  icon,
  onClick,
}: {
  on: boolean;
  label: string;
  icon: ReactNode;
  onClick: () => void;
}) {
  return (
    <motion.button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      whileTap={{ scale: 0.92 }}
      animate={{ scale: on ? 1.02 : 1 }}
      transition={{ type: "spring", stiffness: 500, damping: 17 }}
      className={cn(
        "relative flex w-[7.25rem] shrink-0 snap-start flex-col items-center justify-start gap-1.5 border-2 px-1 py-2 text-center text-xs font-semibold leading-tight text-foreground",
        on ? "border-primary bg-primary-soft" : "border-border bg-background",
      )}
    >
      <span className="grid size-10 shrink-0 place-items-center" aria-hidden>
        {icon}
      </span>
      <span className="min-w-0 max-w-full break-words">{label}</span>
      {on && (
        <motion.span
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring", stiffness: 600, damping: 15 }}
          className="absolute right-1 top-1 grid size-5 place-items-center rounded-full bg-primary text-primary-foreground"
        >
          <Check className="size-3" aria-hidden />
        </motion.span>
      )}
    </motion.button>
  );
}

/** Swipes sideways on a phone; the next card peeks in so it is clear there is more. */
function Rail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div
      role="group"
      aria-label={label}
      className="-mx-5 flex snap-x scroll-px-5 gap-2 overflow-x-auto overscroll-x-contain px-5 py-1 sm:-mx-6 sm:scroll-px-6 sm:px-6"
    >
      {children}
    </div>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="space-y-2.5">
      <div>
        <h3 id={id} className="font-display text-base font-extrabold leading-tight">
          {title}
        </h3>
        {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

const toggle = (list: string[], v: string) =>
  list.includes(v) ? list.filter((x) => x !== v) : [...list, v].slice(0, MAX_FAVOURITES);

/** Sign-up step 4: at least one team, plus sports, competitions and (optionally) a bookmaker. */
export function FavouritesStep({ onNext }: { onNext: () => void }) {
  const { t } = useTranslation("auth");
  const { t: tc } = useTranslation("common");
  const { profile } = useSession();
  const [sports, setSports] = useState<string[]>(["soccer"]);
  const [competitions, setCompetitions] = useState<string[]>([]);
  const [teams, setTeams] = useState<string[]>([]);
  const [bookmaker, setBookmaker] = useState("");
  const [directory, setDirectory] = useState<DirectoryTeam[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    trackEvent("onboarding_step", { step: "favourites", action: "viewed" });
    void fetchDirectory()
      .then(setDirectory)
      .finally(() => setLoaded(true));
  }, []);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q) return directory.filter((d) => d.name.toLowerCase().includes(q)).slice(0, TEAM_LIMIT);
    const featured = FEATURED_TEAMS.flatMap((name) =>
      directory.filter((d) => d.key === badgeKey(name)),
    );
    // Anything picked from a search stays on the rail.
    const picked = directory.filter((d) => teams.includes(d.key));
    return [...new Set([...featured, ...picked])];
  }, [directory, query, teams]);

  // If the team list cannot load, nobody is trapped on this step.
  const unavailable = loaded && directory.length === 0;
  const ready = unavailable || (teams.length > 0 && sports.length > 0);

  const pick = (set: (fn: (v: string[]) => string[]) => void, value: string) => {
    triggerSuccessFeedback();
    set((v) => toggle(v, value));
  };

  const save = async () => {
    if (!profile) return onNext();
    setBusy(true);
    setError(false);
    try {
      await saveFavourites(profile.id, { sports, competitions });
      for (const team of directory.filter((d) => teams.includes(d.key)))
        await setTeamFollow({ key: team.key, name: team.name }, true, "onboarding");
      if (bookmaker) await savePreferredBookmaker(profile.id, bookmaker, "onboarding");
      for (const sport of sports)
        trackEvent("onboarding_favourite", { kind: "sport", what: sport });
      for (const c of competitions)
        trackEvent("onboarding_favourite", { kind: "competition", what: c });
      trackEvent("onboarding_step", { step: "favourites", action: "saved", count: teams.length });
      window.dispatchEvent(new Event("puntr:kickoff:refresh"));
      onNext();
    } catch (err) {
      console.error("onboarding favourites failed", err);
      setError(true);
      setBusy(false);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="space-y-4">
        <StepHeader
          step={4}
          title={t("join.favourites.title")}
          subtitle={t("join.favourites.subtitle")}
        />
        <Section title={t("join.favourites.teams")} hint={t("join.favourites.teamsHint")}>
          <Rail label={t("join.favourites.teams")}>
            {shown.map((team) => (
              <Pick
                key={team.key}
                on={teams.includes(team.key)}
                label={team.name}
                icon={<TeamLogo team={team.name} size="lg" />}
                onClick={() => pick(setTeams, team.key)}
              />
            ))}
          </Rail>
          <Input
            type="search"
            autoComplete="off"
            aria-label={t("join.favourites.search")}
            placeholder={t("join.favourites.search")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-11 text-base"
          />
          {query.trim() && loaded && shown.length === 0 && (
            <p className="text-sm text-muted-foreground">{t("join.favourites.noTeams")}</p>
          )}
        </Section>
        <Section title={t("join.favourites.competitions")}>
          <Rail label={t("join.favourites.competitions")}>
            {/* Every covered competition (launch first, then those added since), so new leagues can be followed. */}
            {coveredSoccerCompetitions().map((c) => (
              <Pick
                key={c.key}
                on={competitions.includes(c.key)}
                label={c.name}
                icon={<CompetitionIcon name={c.name} />}
                onClick={() => pick(setCompetitions, c.key)}
              />
            ))}
          </Rail>
        </Section>
        <Section title={t("join.favourites.sports")} hint={t("join.favourites.sportsNote")}>
          <Rail label={t("join.favourites.sports")}>
            {FAVOURITE_SPORTS.map((s) => (
              <Pick
                key={s}
                on={sports.includes(s)}
                label={tc(`sport.${favouriteSportLabel(s)}`)}
                icon={<span className="text-3xl leading-none">{SPORT_EMOJI[s]}</span>}
                onClick={() => pick(setSports, s)}
              />
            ))}
          </Rail>
        </Section>
        <Section title={t("join.favourites.bookmaker")} hint={t("join.favourites.bookmakerNote")}>
          <div
            role="group"
            aria-label={t("join.favourites.bookmaker")}
            className="flex flex-wrap gap-2"
          >
            {FEATURED_BOOKMAKERS.map((slug) => {
              const on = bookmaker === slug;
              return (
                <motion.button
                  key={slug}
                  type="button"
                  aria-pressed={on}
                  whileTap={{ scale: 0.92 }}
                  transition={{ type: "spring", stiffness: 500, damping: 17 }}
                  onClick={() => {
                    triggerSuccessFeedback();
                    setBookmaker(on ? "" : slug);
                  }}
                  className={cn(
                    "min-h-11 border-2 px-3 font-display text-sm font-extrabold tracking-tight",
                    on
                      ? "border-foreground bg-foreground text-background"
                      : "border-border bg-background text-foreground",
                  )}
                >
                  {bookmakerBySlug(slug)?.name.replace(/ SA$/, "")}
                </motion.button>
              );
            })}
          </div>
        </Section>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {t("join.error.generic")}
          </p>
        )}
        <ActionDock>
          <p
            className="mb-2 text-center text-xs font-semibold text-muted-foreground"
            aria-live="polite"
          >
            {teams.length > 0
              ? t("join.favourites.teamsPicked", { count: teams.length })
              : unavailable
                ? t("join.favourites.unavailable")
                : t("join.favourites.pickOne")}
          </p>
          <Button
            type="button"
            className="h-12 w-full gap-2 text-base"
            disabled={busy || !ready}
            onClick={() => void save()}
          >
            {busy ? t("join.favourites.saving") : t("join.favourites.save")}
            {!busy && <ArrowRight className="size-4" aria-hidden />}
          </Button>
        </ActionDock>
      </div>
    </MotionConfig>
  );
}
