import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import {
  ArenaFailed,
  ArenaLoading,
  ArenaMessage,
  bigButton,
  panel,
  quietButton,
} from "@/components/fantasy-arena/arena-parts";
import { arenaRpc } from "@/lib/fantasy-access";
import { arenaErrorKey, useArena, type MyLeague } from "@/lib/fantasy-arena";
import { showsMemberCount } from "@/lib/leagues-data";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/fantasy-arena/play/leagues/")({ component: LeaguesPage });

function LeaguesPage() {
  const { t } = useTranslation("fantasy-arena");
  const [busy, setBusy] = useState(false);
  const { data, failed, reload } = useArena(
    () => arenaRpc<MyLeague[]>("fantasy_my_leagues"),
    "leagues",
  );
  if (failed) return <ArenaFailed onRetry={reload} />;
  if (!data) return <ArenaLoading />;

  async function set(league: MyLeague, on: boolean) {
    if (!on && !window.confirm(t("leagues.offConfirm", { name: league.name }))) return;
    setBusy(true);
    try {
      await arenaRpc("fantasy_set_league", { p_league: league.id, p_on: on });
      toast.success(t(on ? "leagues.onDone" : "leagues.offDone", { name: league.name }));
      reload();
    } catch (e) {
      toast.error(t(arenaErrorKey(e)));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <header className="space-y-2">
        <h1 className="font-display text-[28px] font-black tracking-[-0.03em]">
          {t("leagues.title")}
        </h1>
        <p className="max-w-xl text-[15px] text-muted-foreground">{t("leagues.lead")}</p>
      </header>
      {data.length === 0 ? (
        <ArenaMessage
          title={t("leagues.emptyTitle")}
          body={t("leagues.emptyBody")}
          action={
            <Link to="/leagues" className={bigButton}>
              {t("leagues.start")}
            </Link>
          }
        />
      ) : (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {data.map((l) => (
            <li key={l.id} className={cn(panel, "flex flex-col justify-between gap-4")}>
              <div>
                <h2 className="font-display text-lg font-extrabold">{l.name}</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {showsMemberCount(l.members)
                    ? t("leagues.ready", { ready: l.ready, members: l.members })
                    : t("leagues.readyNew")}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {l.on && (
                  <Link
                    to="/fantasy-arena/play/leagues/$leagueId"
                    params={{ leagueId: l.id }}
                    className={cn(bigButton, "!min-h-11")}
                  >
                    {t("leagues.open")} <ChevronRight className="size-4" aria-hidden />
                  </Link>
                )}
                {l.captain ? (
                  <button
                    type="button"
                    disabled={busy}
                    className={l.on ? quietButton : cn(bigButton, "!min-h-11")}
                    onClick={() => void set(l, !l.on)}
                  >
                    {t(l.on ? "leagues.off" : "leagues.on")}
                  </button>
                ) : (
                  !l.on && (
                    <p className="text-sm text-muted-foreground">{t("leagues.askCaptain")}</p>
                  )
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
