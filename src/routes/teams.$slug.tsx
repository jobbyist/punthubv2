import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useTranslation } from "react-i18next";

import { AppShell } from "@/components/layout/app-shell";
import { TeamDetail } from "@/components/teams/team-detail";
import { headT } from "@/lib/i18n/head";
import { fetchDirectory, fetchFollowerCounts } from "@/lib/teams/directory";
import { useTeamFollows } from "@/lib/teams/follows";
import { teamFaq, teamHead } from "@/lib/teams/seo";

export const Route = createFileRoute("/teams/$slug")({
  loader: async ({ params }) => {
    const [teams, followers] = await Promise.all([fetchDirectory(), fetchFollowerCounts()]);
    const team = teams.find((x) => x.slug === params.slug);
    if (!team) throw notFound();
    return { team, followers: followers[team.key] };
  },
  head: ({ match, loaderData }) => {
    const team = loaderData?.team;
    if (!team) return {};
    const t = headT(match.context.locale, "teams");
    return teamHead(team, (key, vars) => t(key, vars ?? {}), t("breadcrumb"));
  },
  component: TeamPage,
});

function TeamPage() {
  const { t } = useTranslation("teams");
  const { team, followers } = Route.useLoaderData();
  const follows = useTeamFollows();
  return (
    <AppShell>
      <nav aria-label="Breadcrumb" className="mb-4 text-xs text-muted-foreground">
        <Link to="/" className="hover:underline">
          Puntr
        </Link>{" "}
        /{" "}
        <Link to="/teams" className="hover:underline">
          {t("breadcrumb")}
        </Link>{" "}
        / <span aria-current="page">{team.name}</span>
      </nav>
      <div className="mx-auto max-w-2xl">
        <h1 className="sr-only">{team.name}</h1>
        <TeamDetail team={team} follows={follows} followers={followers} source="team_page" />
        <section aria-labelledby="team-about" className="mt-8 border-t border-border pt-6">
          <h2 id="team-about" className="text-lg">
            {t("seo.aboutTitle", { team: team.name })}
          </h2>
          <dl className="mt-3 space-y-4 text-sm">
            {teamFaq(team, (key, vars) => t(key, vars ?? {})).map((f) => (
              <div key={f.question}>
                <dt className="font-semibold">{f.question}</dt>
                <dd className="mt-1 text-muted-foreground">{f.answer}</dd>
              </div>
            ))}
          </dl>
        </section>
        <Link
          to="/teams"
          className="mt-8 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          {t("detail.back")}
        </Link>
      </div>
    </AppShell>
  );
}
