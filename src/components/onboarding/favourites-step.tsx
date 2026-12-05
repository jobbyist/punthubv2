import { Check } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import { OptionalStepHeader } from "@/components/onboarding/join-progress";
import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { trackEvent } from "@/lib/analytics";
import { bookmakerDirectory } from "@/lib/bookmaker-directory";
import { FAVOURITE_SPORTS, MAX_FAVOURITES, saveFavourites } from "@/lib/preferences";
import { savePreferredBookmaker } from "@/lib/preferred-bookmaker";
import { soccerCoverage } from "@/lib/sports/coverage";
import { fetchDirectory, type DirectoryTeam } from "@/lib/teams/directory";
import { setTeamFollow } from "@/lib/teams/follows";
import { cn } from "@/lib/utils";

const TEAM_LIMIT = 12;

function Chip({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "inline-flex min-h-10 items-center gap-1.5 border px-3 text-sm font-semibold",
        on ? "border-primary bg-primary-soft text-primary" : "border-border hover:bg-muted",
      )}
    >
      {on && <Check className="size-3.5" aria-hidden />}
      {label}
    </button>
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
    <div className="space-y-5">
      <OptionalStepHeader
        step={4}
        title={t("join.favourites.title")}
        subtitle={t("join.favourites.subtitle")}
        onSkip={skip}
        skipDisabled={busy}
      />
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">{t("join.favourites.sports")}</legend>
        <div className="flex flex-wrap gap-2">
          {FAVOURITE_SPORTS.map((s) => (
            <Chip
              key={s}
              on={sports.includes(s)}
              label={tc(`sport.${s}`)}
              onClick={() => setSports((v) => toggle(v, s))}
            />
          ))}
        </div>
        <p className="text-xs text-muted-foreground">{t("join.favourites.sportsNote")}</p>
      </fieldset>
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">{t("join.favourites.teams")}</legend>
        <Input
          type="search"
          aria-label={t("join.favourites.search")}
          placeholder={t("join.favourites.search")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="flex flex-wrap gap-2">
          {shown.map((team) => (
            <Chip
              key={team.key}
              on={teams.includes(team.key)}
              label={team.name}
              onClick={() => setTeams((v) => toggle(v, team.key))}
            />
          ))}
        </div>
      </fieldset>
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">{t("join.favourites.competitions")}</legend>
        <div className="flex flex-wrap gap-2">
          {soccerCoverage()
            .filter((c) => c.phase === "launch")
            .map((c) => (
              <Chip
                key={c.key}
                on={competitions.includes(c.key)}
                label={c.name}
                onClick={() => setCompetitions((v) => toggle(v, c.key))}
              />
            ))}
        </div>
      </fieldset>
      <div className="space-y-1.5">
        <Label htmlFor="o-bookmaker">{t("join.favourites.bookmaker")}</Label>
        <select
          id="o-bookmaker"
          value={bookmaker}
          onChange={(e) => setBookmaker(e.target.value)}
          className="h-10 w-full border border-input bg-background px-3 text-sm"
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
        <p className="text-xs text-muted-foreground">{t("join.favourites.bookmakerNote")}</p>
      </div>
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
