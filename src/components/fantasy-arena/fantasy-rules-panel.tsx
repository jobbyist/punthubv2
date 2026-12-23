import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
  FANTASY_RULE_PRESETS,
  fetchFantasyLeagueRules,
  saveFantasyLeagueRules,
  type FantasyLeagueRulesState,
} from "@/lib/fantasy-rules";
import type { FantasySport } from "@/lib/fantasy-drafts";

export function FantasyRulesPanel({
  leagueId,
  sport,
  isCaptain,
}: {
  leagueId: string;
  sport: FantasySport;
  isCaptain: boolean;
}) {
  const { t } = useTranslation("fantasy-arena");
  const [state, setState] = useState<FantasyLeagueRulesState | null>(null);
  const [saving, setSaving] = useState(false);
  const preset = FANTASY_RULE_PRESETS[sport];

  useEffect(() => {
    let active = true;
    fetchFantasyLeagueRules(leagueId)
      .then((value) => active && setState(value))
      .catch(
        () =>
          active && setState({ rules: null, locked: false, can_edit: false, schemaReady: false }),
      );
    return () => {
      active = false;
    };
  }, [leagueId, sport]);

  async function save() {
    setSaving(true);
    try {
      await saveFantasyLeagueRules(leagueId, sport);
      setState(await fetchFantasyLeagueRules(leagueId));
      toast.success(t("draft.rules.saved"));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("draft.rules.error"));
    } finally {
      setSaving(false);
    }
  }

  const locked = state?.locked ?? false;
  const schemaReady = state?.schemaReady ?? false;
  const values = state?.rules?.rules ?? {};
  const value = (key: string, fallback: string | number) => String(values[key] ?? fallback);

  return (
    <section className="card-surface p-5 sm:p-7" aria-labelledby="fantasy-rules-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-extrabold text-primary">{t("draft.rules.eyebrow")}</p>
          <h2 id="fantasy-rules-title" className="mt-1 text-lg font-extrabold">
            {t("draft.rules.title")}
          </h2>
        </div>
        <span className="rounded-full border border-border px-3 py-1 text-xs font-semibold">
          {state?.rules?.rules_version ?? preset.version}
        </span>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">{t("draft.rules.body")}</p>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl bg-muted/50 p-3">
          <p className="text-xs text-muted-foreground">{t("draft.rules.roster")}</p>
          <p className="mt-1 text-xl font-black">{value("roster_size", preset.rosterSize)}</p>
        </div>
        <div className="rounded-xl bg-muted/50 p-3">
          <p className="text-xs text-muted-foreground">{t("draft.rules.starters")}</p>
          <p className="mt-1 text-xl font-black">{value("starters", preset.starters)}</p>
        </div>
        <div className="rounded-xl bg-muted/50 p-3">
          <p className="text-xs text-muted-foreground">{t("draft.rules.bench")}</p>
          <p className="mt-1 text-xl font-black">{value("bench", preset.bench)}</p>
        </div>
        <div className="rounded-xl bg-muted/50 p-3">
          <p className="text-xs text-muted-foreground">{t("draft.rules.maxClub")}</p>
          <p className="mt-1 text-xl font-black">
            {value("max_per_club", preset.maxPerClub ?? "—")}
          </p>
        </div>
      </div>
      {sport === "basketball" && (
        <p className="mt-3 text-xs text-muted-foreground">
          {t("draft.rules.positions", {
            positions:
              (Array.isArray(values.positions) ? (values.positions as string[]) : undefined)?.join(
                " · ",
              ) ?? preset.positions?.join(" · "),
          })}
        </p>
      )}
      {sport === "soccer" && (
        <p className="mt-3 text-xs text-muted-foreground">
          {t("draft.rules.soccerExtras", {
            captain: value("captain_multiplier", 2),
            transfers: value("free_transfers_per_gameweek", 1),
            bank: value("transfer_bank_limit", 2),
          })}
        </p>
      )}
      <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3">
        <p className="text-sm font-semibold">{t("draft.rules.scoringPending")}</p>
        <p className="mt-1 text-xs text-muted-foreground">{t("draft.rules.scoringPendingBody")}</p>
      </div>
      {!schemaReady && (
        <p className="mt-3 text-xs text-muted-foreground">{t("draft.rules.migrationPending")}</p>
      )}
      {locked && (
        <p className="mt-3 text-xs font-semibold text-muted-foreground">
          {t("draft.rules.locked")}
        </p>
      )}
      {isCaptain && schemaReady && !locked && (
        <Button className="mt-4" size="sm" onClick={() => void save()} disabled={saving}>
          {saving ? t("draft.rules.saving") : t("draft.rules.save")}
        </Button>
      )}
    </section>
  );
}
