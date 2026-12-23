import { createFileRoute } from "@tanstack/react-router";

import { ArenaLanding } from "@/components/fantasy-arena/arena-landing";
import { headT } from "@/lib/i18n/head";

export const Route = createFileRoute("/fantasy-arena/")({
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
  component: ArenaLanding,
});
