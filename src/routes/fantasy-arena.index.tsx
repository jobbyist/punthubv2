import { createFileRoute } from "@tanstack/react-router";

import { ArenaLanding } from "@/components/fantasy-arena/arena-landing";
import { arenaLineup } from "@/lib/arena-showcase";
import { openArenaSports } from "@/lib/fantasy-access";
import { headT } from "@/lib/i18n/head";

export const Route = createFileRoute("/fantasy-arena/")({
  loader: async () => ({ sports: await openArenaSports() }),
  head: ({ match, loaderData }) => {
    const t = headT(match.context.locale, "fantasy-arena");
    const lineup = arenaLineup(loaderData?.sports ?? []);
    const description = t(lineup === "soccer" ? "meta.description" : `meta.sports.${lineup}`);
    return {
      links: [{ rel: "canonical", href: "https://puntr.co.za/fantasy-arena" }],
      meta: [
        { title: t("meta.title") },
        { name: "description", content: description },
        { property: "og:title", content: t("meta.title") },
        { property: "og:description", content: description },
        { property: "og:url", content: "https://puntr.co.za/fantasy-arena" },
      ],
    };
  },
  component: ArenaPage,
});

function ArenaPage() {
  return <ArenaLanding sports={Route.useLoaderData().sports} />;
}
