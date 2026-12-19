/**
 * Search and AI metadata for team pages (owner, 19 Dec 2026: "every team, particularly PSL teams, optimised for SEO").
 * Pure and unit-tested: the route head() and the visible "About" section both read from here, so the FAQ that search
 * engines and AI assistants see matches the text on the page. PSL clubs get the local wording people search with
 * ("PSL", "log", "Betway Premiership") and South Africa as their location.
 */
import { formatDate } from "@/lib/format";
import type { DirectoryTeam } from "@/lib/teams/directory";

export const SITE = "https://puntr.co.za";
const OG_FALLBACK = `${SITE}/og/puntr.png`;

type T = (key: string, vars?: Record<string, unknown>) => string;

export function isPslTeam(team: Pick<DirectoryTeam, "competitions" | "standing">): boolean {
  return team.standing?.competitionKey === "psl" || team.competitions.some((c) => c.key === "psl");
}

/** The competition a team is best known for: its table competition, else its first covered competition. */
export function primaryCompetition(team: Pick<DirectoryTeam, "competitions" | "standing">): string {
  return team.standing?.competition ?? team.competitions[0]?.name ?? "football";
}

export interface TeamFaq {
  question: string;
  answer: string;
}

/** The questions people ask about a team, answered from verified data only (no guesses). */
export function teamFaq(team: DirectoryTeam, t: T): TeamFaq[] {
  const competition = primaryCompetition(team);
  const psl = isPslTeam(team);
  const out: TeamFaq[] = [];
  const s = team.standing;
  if (s)
    out.push({
      question: t(psl ? "seo.faq.positionQPsl" : "seo.faq.positionQ", {
        team: team.name,
        competition: s.competition,
      }),
      answer: t("seo.faq.positionA", {
        team: team.name,
        position: s.position,
        teams: s.teams || "",
        competition: s.competition,
        points: s.points,
        played: s.played,
        won: s.won,
        drawn: s.drawn,
        lost: s.lost,
      }),
    });
  const n = team.nextFixture;
  out.push({
    question: t("seo.faq.nextQ", { team: team.name }),
    answer: n
      ? t(n.venue === "H" ? "seo.faq.nextHomeA" : "seo.faq.nextAwayA", {
          team: team.name,
          opponent: n.opponent,
          date: formatDate(n.kickoffAt),
          competition: n.competition,
        })
      : t("seo.faq.nextNoneA", { team: team.name }),
  });
  out.push({
    question: t("seo.faq.competitionsQ", { team: team.name }),
    answer: t("seo.faq.competitionsA", {
      team: team.name,
      competitions: team.competitions.map((c) => c.name).join(", ") || competition,
    }),
  });
  out.push({
    question: t("seo.faq.predictQ", { team: team.name }),
    answer: t("seo.faq.predictA", { team: team.name }),
  });
  return out;
}

/** Cuts text to a search snippet length at a word boundary. */
export function snippet(text: string, max = 158): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:.]$/, "")}…`;
}

export function teamTitle(team: DirectoryTeam, t: T): string {
  return t(isPslTeam(team) ? "seo.titlePsl" : "seo.title", {
    team: team.name,
    competition: primaryCompetition(team),
  });
}

export function teamDescription(team: DirectoryTeam, t: T): string {
  const s = team.standing;
  const n = team.nextFixture;
  const parts = [
    s
      ? t(isPslTeam(team) ? "seo.descStandingPsl" : "seo.descStanding", {
          team: team.name,
          position: s.position,
          competition: s.competition,
          points: s.points,
          played: s.played,
        })
      : t("seo.descNoTable", { team: team.name, competition: primaryCompetition(team) }),
    n
      ? t("seo.descNext", {
          opponent: n.opponent,
          venue: t(n.venue === "H" ? "seo.home" : "seo.away"),
          date: formatDate(n.kickoffAt),
        })
      : null,
    t("seo.descTail"),
  ];
  return snippet(parts.filter(Boolean).join(" "));
}

/** schema.org graph for a team page: SportsTeam, its next match, the FAQ, the breadcrumb and the page itself. */
export function teamJsonLd(team: DirectoryTeam, t: T, faq: TeamFaq[], breadcrumb: string) {
  const url = `${SITE}/teams/${team.slug}`;
  const psl = isPslTeam(team);
  const logo = team.badge?.startsWith("https://") ? team.badge : null;
  const teamId = `${url}#team`;
  const n = team.nextFixture;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SportsTeam",
        "@id": teamId,
        name: team.name,
        sport: "Association football",
        url,
        ...(logo ? { logo, image: logo } : {}),
        ...(team.sameAs ? { sameAs: [team.sameAs] } : {}),
        ...(psl
          ? {
              location: { "@type": "Country", name: "South Africa" },
              keywords: `${team.name}, PSL, Betway Premiership, South African football`,
            }
          : {}),
        memberOf: team.competitions.map((c) => ({
          "@type": "SportsOrganization",
          name: c.name,
          ...(c.key === "psl" ? { alternateName: "PSL" } : {}),
        })),
      },
      ...(n
        ? [
            {
              "@type": "SportsEvent",
              "@id": `${SITE}/match/${n.id}#event`,
              name:
                n.venue === "H" ? `${team.name} vs ${n.opponent}` : `${n.opponent} vs ${team.name}`,
              startDate: n.kickoffAt,
              url: `${SITE}/match/${n.id}`,
              sport: "Association football",
              eventStatus: "https://schema.org/EventScheduled",
              superEvent: { "@type": "SportsOrganization", name: n.competition },
              ...(n.venue === "H"
                ? {
                    homeTeam: { "@id": teamId },
                    awayTeam: { "@type": "SportsTeam", name: n.opponent },
                  }
                : {
                    awayTeam: { "@id": teamId },
                    homeTeam: { "@type": "SportsTeam", name: n.opponent },
                  }),
            },
          ]
        : []),
      {
        "@type": "FAQPage",
        "@id": `${url}#faq`,
        mainEntity: faq.map((f) => ({
          "@type": "Question",
          name: f.question,
          acceptedAnswer: { "@type": "Answer", text: f.answer },
        })),
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${url}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Puntr", item: `${SITE}/` },
          { "@type": "ListItem", position: 2, name: breadcrumb, item: `${SITE}/teams` },
          { "@type": "ListItem", position: 3, name: team.name, item: url },
        ],
      },
      {
        "@type": "ProfilePage",
        "@id": url,
        url,
        name: teamTitle(team, t),
        description: teamDescription(team, t),
        inLanguage: "en-ZA",
        about: { "@id": teamId },
        mainEntity: { "@id": teamId },
        breadcrumb: { "@id": `${url}#breadcrumb` },
        isPartOf: { "@type": "WebSite", name: "Puntr", url: `${SITE}/` },
        ...(logo ? { primaryImageOfPage: logo } : {}),
      },
    ],
  };
}

/** Head tags for a team page. */
export function teamHead(team: DirectoryTeam, t: T, breadcrumb: string) {
  const url = `${SITE}/teams/${team.slug}`;
  const title = teamTitle(team, t);
  const description = teamDescription(team, t);
  const image = team.badge?.startsWith("https://") ? team.badge : OG_FALLBACK;
  const faq = teamFaq(team, t);
  return {
    links: [{ rel: "canonical", href: url }],
    meta: [
      { title },
      { name: "description", content: description },
      { name: "robots", content: "index, follow, max-image-preview:large" },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "profile" },
      { property: "og:url", content: url },
      { property: "og:site_name", content: "Puntr" },
      { property: "og:locale", content: "en_ZA" },
      { property: "og:image", content: image },
      { property: "og:image:alt", content: t("seo.imageAlt", { team: team.name }) },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: description },
      { name: "twitter:image", content: image },
    ],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify(teamJsonLd(team, t, faq, breadcrumb)).replace(/</g, "\\u003c"),
      },
    ],
  };
}
