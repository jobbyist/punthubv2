import { createFileRoute } from "@tanstack/react-router";

import { ArenaLanding } from "@/components/fantasy-arena/arena-landing";
import { beforeOpening, extraStages } from "@/lib/arena-showcase";
import { openArenaExtras, openArenaSports } from "@/lib/fantasy-access";
import { headT } from "@/lib/i18n/head";

export const Route = createFileRoute("/fantasy-arena/")({
  loader: async () => {
    const [open, extras] = await Promise.all([openArenaSports(), openArenaExtras()]);
    return { open, soon: beforeOpening(), extras: extraStages(extras) };
  },
  head: ({ match }) => {
    const t = headT(match.context.locale, "fantasy-arena");
    return {
      links: [{ rel: "canonical", href: "https://puntr.co.za/fantasy-arena" }],
      meta: [
        { title: t("meta.title") },
        { name: "description", content: t("meta.description") },
        { property: "og:title", content: t("meta.title") },
        { property: "og:description", content: t("meta.description") },
        { property: "og:url", content: "https://puntr.co.za/fantasy-arena" },
      ],
    };
  },
  component: ArenaPage,
});

function ArenaPage() {
  return <ArenaLanding {...Route.useLoaderData()} />;
}
