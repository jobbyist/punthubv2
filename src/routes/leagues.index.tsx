import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { PslSeasonLeagueCard } from "@/components/competitions/psl-season-league";
import { Users } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { GiveawayHowItWorks } from "@/components/growth/giveaway-how-it-works";
import { MiniLeaguesPromo } from "@/components/growth/mini-leagues-promo";

import { EmptyState } from "@/components/empty-state";
import { BringPoolButton } from "@/components/leagues/bring-pool";
import { AppShell, PageHeading } from "@/components/layout/app-shell";
import { RgNotice } from "@/components/rg-notice";
import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { trackEvent } from "@/lib/analytics";
import { headT } from "@/lib/i18n/head";
import {
  createLeague,
  fetchMyLeagues,
  leagueErrorKey,
  LEAGUE_SEASONS,
  MAX_LEAGUES_PER_MEMBER,
  type LeagueSeason,
  type LeagueSummary,
} from "@/lib/leagues-data";

export const Route = createFileRoute("/leagues/")({
  head: ({ match }) => {
    const t = headT(match.context.locale, "leagues");
    return {
      links: [{ rel: "canonical", href: "https://puntr.co.za/leagues" }],
      meta: [
        { title: t("meta.title") },
        { name: "description", content: t("meta.description") },
        { property: "og:title", content: t("meta.title") },
        { property: "og:description", content: t("meta.description") },
      ],
    };
  },
  component: LeaguesHub,
});

function LeaguesHub() {
  const { t } = useTranslation("leagues");
  const { t: tp } = useTranslation("pools");
  const { user, loading } = useSession();
  const navigate = useNavigate();
  const [leagues, setLeagues] = useState<LeagueSummary[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [name, setName] = useState("");
  const [season, setSeason] = useState<LeagueSeason>("ongoing");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user) {
      setLeagues(null);
      return;
    }
    let live = true;
    fetchMyLeagues()
      .then((l) => live && setLeagues(l))
      .catch((e: unknown) => {
        console.error("leagues failed", e);
        if (live) setFailed(true);
      });
    return () => {
      live = false;
    };
  }, [user]);

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    const clean = name.trim();
    if (clean.length < 3 || clean.length > 30 || busy) return;
    setBusy(true);
    try {
      const id = await createLeague(clean, season);
      trackEvent("league_created", { season });
      void navigate({ to: "/leagues/$leagueId", params: { leagueId: id } });
    } catch (err) {
      toast.error(t(`errors.${leagueErrorKey(err instanceof Error ? err.message : "")}`));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell>
      <PageHeading art="podium" title={t("title")} subtitle={t("subtitle")} />

      <MiniLeaguesPromo variant="page" />
      <GiveawayHowItWorks />
      <PslSeasonLeagueCard placement="leagues" showTable={false} className="mb-8" />

      <section
        className="card-surface mb-8 flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6"
        aria-labelledby="bring-pool-hub"
      >
        <div className="max-w-xl">
          <h2 id="bring-pool-hub" className="text-lg">
            {tp("hub.title")}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">{tp("hub.body")}</p>
        </div>
        <BringPoolButton surface="leagues_hub" />
      </section>

      <section className="card-surface mb-8 p-5 sm:p-6" aria-labelledby="league-how">
        <h2 id="league-how" className="text-lg">
          {t("how.title")}
        </h2>
        <ol className="mt-4 grid gap-3 sm:grid-cols-2">
          {(["s1", "s2", "s3", "s4"] as const).map((k, i) => (
            <li key={k} className="flex gap-3 text-sm text-muted-foreground">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                {i + 1}
              </span>
              <span>{t(`how.${k}`)}</span>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-sm text-muted-foreground">{t("how.scoring")}</p>
      </section>

      {!loading && !user ? (
        <EmptyState
          art="podium"
          title={t("signedOut.title")}
          body={t("signedOut.body")}
          action={
            <Button asChild>
              <Link to="/join" search={{ next: "/leagues" }}>
                {t("signedOut.cta")}
              </Link>
            </Button>
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <section aria-labelledby="my-leagues">
            <h2 id="my-leagues" className="mb-3 text-lg">
              {t("mine.title")}
            </h2>
            {failed ? (
              <EmptyState art="podium" title={t("errors.generic")} body="" />
            ) : leagues === null ? (
              <div className="h-28 animate-pulse rounded-xl bg-muted" />
            ) : leagues.length === 0 ? (
              <EmptyState art="podium" title={t("mine.empty")} body={t("mine.emptyBody")} />
            ) : (
              <ul className="grid gap-3">
                {leagues.map((l) => (
                  <li key={l.id}>
                    <Link
                      to="/leagues/$leagueId"
                      params={{ leagueId: l.id }}
                      className="card-surface flex items-center justify-between gap-3 p-4 transition-colors hover:border-primary"
                    >
                      <span>
                        <span className="block font-display text-base font-bold">{l.name}</span>
                        <span className="text-xs text-muted-foreground">
                          {t(
                            `season.${l.season_key === "festive-2026" ? "festive" : l.season_key.startsWith("psl-") ? "psl" : "ongoing"}`,
                          )}
                        </span>
                      </span>
                      <span className="flex items-center gap-1.5 text-sm text-muted-foreground tnum">
                        <Users className="size-4" aria-hidden />
                        {t("mine.members", { count: l.members, max: l.max_members })}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <form
            onSubmit={onCreate}
            className="card-surface h-fit p-5"
            aria-labelledby="create-title"
          >
            <h2 id="create-title" className="text-lg">
              {t("create.title")}
            </h2>
            <label htmlFor="league-name" className="mt-4 block text-sm font-semibold">
              {t("create.name")}
            </label>
            <Input
              id="league-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("create.placeholder")}
              minLength={3}
              maxLength={30}
              required
              className="mt-1"
            />
            <fieldset className="mt-4">
              <legend className="text-sm font-semibold">{t("create.season")}</legend>
              <div className="mt-2 grid gap-2">
                {LEAGUE_SEASONS.map((s) => (
                  <label key={s} className="flex items-center gap-2 text-sm">
                    <input
                      type="radio"
                      name="season"
                      value={s}
                      checked={season === s}
                      onChange={() => setSeason(s)}
                    />
                    {t(`season.${s === "festive-2026" ? "festiveLong" : "ongoingLong"}`)}
                  </label>
                ))}
              </div>
            </fieldset>
            <Button type="submit" className="mt-5 w-full" disabled={busy || name.trim().length < 3}>
              {t("create.cta")}
            </Button>
            <p className="mt-3 text-xs text-muted-foreground">
              {t("create.limit", { count: MAX_LEAGUES_PER_MEMBER })}
            </p>
            <BringPoolButton
              surface="leagues_create"
              variant="link"
              size="sm"
              className="mt-2 h-auto whitespace-normal px-0 text-left text-xs"
            >
              {tp("hub.link")}
            </BringPoolButton>
          </form>
        </div>
      )}

      <RgNotice variant="compact" className="mt-8" />
    </AppShell>
  );
}
