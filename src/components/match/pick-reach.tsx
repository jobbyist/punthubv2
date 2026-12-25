import { Link } from "@tanstack/react-router";
import { ChevronRight, Medal } from "lucide-react";
import { useTranslation } from "react-i18next";

import { useSession } from "@/components/session";
import { useAsync } from "@/hooks/use-async";
import { fetchMyLeagues, showsMemberCount } from "@/lib/leagues-data";

/** "One pick, two leagues": which of the member's Mini-Leagues a pick on any match counts in. Nothing for guests. */
export function PickReach() {
  const { t } = useTranslation("matchcard");
  const { user, profile } = useSession();
  const id = user && profile ? user.id : null;
  const { data } = useAsync(() => (id ? fetchMyLeagues() : Promise.resolve([])), [id]);
  // Simple score leagues use their own score picks, so a public pick does not count there.
  const leagues = (data ?? []).filter((l) => l.scoring_mode === "markets");
  if (!leagues.length) return null;
  return (
    <section className="rounded-2xl bg-sun p-5 text-sun-ink">
      <h3 className="flex items-center gap-2 text-lg font-extrabold">
        <Medal className="size-5" aria-hidden /> {t("reach.title", { count: leagues.length })}
      </h3>
      <ul className="mt-1 divide-y divide-current/15">
        {leagues.slice(0, 4).map((l) => (
          <li key={l.id}>
            <Link
              to="/leagues/$leagueId"
              params={{ leagueId: l.id }}
              className="flex min-h-13 items-center justify-between gap-3 text-base font-semibold hover:underline"
            >
              <span className="min-w-0 truncate">{l.name}</span>
              <span className="flex shrink-0 items-center gap-1 text-sm font-normal tnum">
                {showsMemberCount(l.members) && t("reach.members", { count: l.members })}
                <ChevronRight className="size-4" aria-hidden />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
