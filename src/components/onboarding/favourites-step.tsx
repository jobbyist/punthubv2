import { Check } from "lucide-react";
import { useEffect, useId, useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { CompetitionBadge } from "@/components/match/competition-badge";
import { TeamLogo } from "@/components/team-logo";
import { OptionalStepHeader } from "@/components/onboarding/join-progress";
import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { trackEvent } from "@/lib/analytics";
import { bookmakerDirectory } from "@/lib/bookmaker-directory";
import { competitionMeta } from "@/lib/match/competition-meta";
import {
  FAVOURITE_SPORTS,
  favouriteSportLabel,
  MAX_FAVOURITES,
  saveFavourites,
} from "@/lib/preferences";
import { savePreferredBookmaker } from "@/lib/preferred-bookmaker";
import { soccerCoverage } from "@/lib/sports/coverage";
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
  const { logo } = competitionMeta(name);
  if (!logo) return <CompetitionBadge name={name} showName={false} />;
  return (
    <span className="flex size-8 items-center justify-center overflow-hidden rounded-full bg-white ring-1 ring-border">
      <img src={logo} alt="" loading="lazy" className="size-6 object-contain" />
    </span>
  );
}

/** A selectable tile: picture (emoji, badge or logo), name and a tick when chosen. */
function Tile({
  on,
  label,
  icon,
  stacked,
  onClick,
}: {
  on: boolean;
  label: string;
  icon: ReactNode;
  /** Picture above the name, for long team and competition names on narrow screens. */
  stacked?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "relative flex min-h-14 min-w-0 items-center border-2 py-2 text-sm font-semibold leading-snug text-foreground",
        stacked
          ? "flex-col justify-center gap-1.5 px-1.5 py-3 text-center"
          : "gap-2 px-2 text-left",
        on ? "border-primary bg-primary-soft" : "border-border bg-background hover:bg-muted",
      )}
    >
      <span className="grid size-8 shrink-0 place-items-center" aria-hidden>
        {icon}
      </span>
      <span className={cn("min-w-0 break-words", !stacked && "flex-1")}>{label}</span>
      {on && (
        <Check
          className={cn("size-4 shrink-0 text-primary", stacked && "absolute right-1.5 top-1.5")}
          aria-hidden
        />
      )}
    </button>
  );
}

/** One favourites section with its own large heading, so the four choices are easy to tell apart. */
function Section({
  title,
  count,
  children,
}: {
  title: string;
  count?: number;
  children: ReactNode;
}) {
  const { t } = useTranslation("auth");
  const id = useId();
  return (
    <section aria-labelledby={id} className="space-y-3 border-t-2 border-foreground pt-4">
      <div className="flex items-baseline justify-between gap-3">
        <h3 id={id} className="font-display text-lg font-extrabold leading-tight">
          {title}
        </h3>
        {!!count && (
          <span className="shrink-0 bg-primary px-2 py-0.5 text-xs font-bold text-primary-foreground">
            {t("join.favourites.selected", { count })}
          </span>
        )}
      </div>
      {children}
    </section>
  );
}

const toggle = (list: string[], v: string) =>
  list.includes(v) ? list.filter((x) => x !== v) : [...list, v].slice(0, MAX_FAVOURITES);

/** Sign-up step 4: sports, teams, competitions and the bookmaker the member uses. Saved to their own profile. */
export function FavouritesStep({ onNext }: { onNext: () => void }) {
  const { t } = useTranslation("auth");
  const { t: tc } = useTranslation("common");
  const { profile } = useSession();
  const [sports, setSports] = useState<string[]>(["soccer"]);
  const [competitions, setCompetitions] = useState<string[]>([]);
  const [teams, setTeams] = useState<string[]>([]);
  const [bookmaker, setBookmaker] = useState("");
  const [directory, setDirectory] = useState<DirectoryTeam[]>([]);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    trackEvent("onboarding_step", { step: "favourites", action: "viewed" });
    void fetchDirectory().then(setDirectory);
  }, []);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matches = directory.filter((team) => !q || team.name.toLowerCase().includes(q));
    // South African clubs first, and anything already picked stays on screen.
    matches.sort((a, b) => Number(b.region === "sa") - Number(a.region === "sa"));
    const picked = directory.filter((team) => teams.includes(team.key));
    return [...new Set([...picked, ...matches])].slice(0, Math.max(TEAM_LIMIT, picked.length));
  }, [directory, query, teams]);

  const skip = () => {
    trackEvent("onboarding_step", { step: "favourites", action: "skipped" });
    onNext();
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
    <div className="space-y-6">
      <OptionalStepHeader
        step={4}
        title={t("join.favourites.title")}
        subtitle={t("join.favourites.subtitle")}
        onSkip={skip}
        skipDisabled={busy}
      />
      <Section title={t("join.favourites.sports")} count={sports.length}>
        <div className="grid grid-cols-2 gap-2">
          {FAVOURITE_SPORTS.map((s) => (
            <Tile
              key={s}
              on={sports.includes(s)}
              label={tc(`sport.${favouriteSportLabel(s)}`)}
              icon={<span className="text-2xl leading-none">{SPORT_EMOJI[s]}</span>}
              onClick={() => setSports((v) => toggle(v, s))}
            />
          ))}
        </div>
        <p className="text-sm text-muted-foreground">{t("join.favourites.sportsNote")}</p>
      </Section>
      <Section title={t("join.favourites.teams")} count={teams.length}>
        <Input
          type="search"
          aria-label={t("join.favourites.search")}
          placeholder={t("join.favourites.search")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="h-11 text-base"
        />
        <div className="grid grid-cols-2 gap-2">
          {shown.map((team) => (
            <Tile
              key={team.key}
              stacked
              on={teams.includes(team.key)}
              label={team.name}
              icon={<TeamLogo team={team.name} size="sm" />}
              onClick={() => setTeams((v) => toggle(v, team.key))}
            />
          ))}
        </div>
      </Section>
      <Section title={t("join.favourites.competitions")} count={competitions.length}>
        <div className="grid grid-cols-2 gap-2">
          {soccerCoverage()
            .filter((c) => c.phase === "launch")
            .map((c) => (
              <Tile
                key={c.key}
                stacked
                on={competitions.includes(c.key)}
                label={c.name}
                icon={<CompetitionIcon name={c.name} />}
                onClick={() => setCompetitions((v) => toggle(v, c.key))}
              />
            ))}
        </div>
      </Section>
      <Section title={t("join.favourites.bookmaker")}>
        <select
          id="o-bookmaker"
          aria-label={t("join.favourites.bookmaker")}
          value={bookmaker}
          onChange={(e) => setBookmaker(e.target.value)}
          className="h-11 w-full border border-input bg-background px-3 text-base"
        >
          <option value="">{t("join.favourites.noBookmaker")}</option>
          {bookmakerDirectory
            .filter((b) => b.licenceType !== "offshore")
            .map((b) => (
              <option key={b.slug} value={b.slug}>
                {b.name}
              </option>
            ))}
        </select>
        <p className="text-sm text-muted-foreground">{t("join.favourites.bookmakerNote")}</p>
      </Section>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {t("join.error.generic")}
        </p>
      )}
      <Button type="button" className="h-11 w-full" disabled={busy} onClick={() => void save()}>
        {busy ? t("join.favourites.saving") : t("join.favourites.save")}
      </Button>
    </div>
  );
}
