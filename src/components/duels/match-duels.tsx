import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { fetchDuels, type DuelSummary } from "@/lib/duels-data";

import { ChallengeDialog, type ChallengeFixture } from "./challenge-dialog";
import { DuelCard } from "./duel-card";

/** Open and live duels for one fixture, plus a fixture-scoped duel creation action. */
export function MatchDuels({ fixture, open }: { fixture: ChallengeFixture; open: boolean }) {
  const { t } = useTranslation("duels");
  const [duels, setDuels] = useState<{ open: DuelSummary[]; active: DuelSummary[] } | null>(null);

  useEffect(() => {
    let live = true;
    Promise.all([fetchDuels("open", fixture.id, 12), fetchDuels("live", fixture.id, 12)])
      .then(([openDuels, activeDuels]) => {
        if (live) setDuels({ open: openDuels, active: activeDuels });
      })
      .catch((error: unknown) => {
        console.error("match duels failed", error);
        if (live) setDuels({ open: [], active: [] });
      });
    return () => {
      live = false;
    };
  }, [fixture.id]);

  const renderList = (items: DuelSummary[] | undefined, label: string) => (
    <section className="space-y-3" aria-label={label}>
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-base font-extrabold">{label}</h3>
        <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-bold tabular-nums">
          {items?.length ?? 0}
        </span>
      </div>
      {duels === null ? (
        <div className="h-24 animate-pulse rounded-xl bg-muted" />
      ) : items && items.length > 0 ? (
        <ul className="grid gap-4 sm:grid-cols-2">
          {items.map((duel) => (
            <li key={duel.id}>
              <DuelCard duel={duel} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-xl border border-dashed border-border px-4 py-5 text-sm text-muted-foreground">
          {t("match.none")}
        </p>
      )}
    </section>
  );

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/10 via-background to-background p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-primary">
              CREATE A DUEL
            </p>
            <h3 className="mt-1 text-lg font-black">Back your call head-to-head</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Challenge a friend on this fixture for PuntPoints.
            </p>
          </div>
          {open ? (
            <ChallengeDialog
              fixtures={[fixture]}
              initialStake={50}
              shareAfterCreate
              trigger={
                <button
                  type="button"
                  className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg bg-primary px-4 text-sm font-bold text-primary-foreground shadow-sm transition-transform hover:scale-[1.02] active:scale-[0.98]"
                >
                  Create fixture duel · 50 PP
                </button>
              }
            />
          ) : (
            <span className="rounded-lg bg-muted px-3 py-2 text-xs font-semibold text-muted-foreground">
              Duel creation is closed for this fixture
            </span>
          )}
        </div>
      </section>
      {renderList(duels?.open, "Open Duels")}
      {renderList(duels?.active, "Active Duels")}
    </div>
  );
}
