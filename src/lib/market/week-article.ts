import { formatDayMonth } from "@/lib/format";
import type { Side } from "@/lib/market/moves";
import {
  disagreements,
  SIDES_OF_THE_WEEK,
  teamOf,
  wasRight,
  weekWinner,
  type Caller,
  type Week,
  type WeekMatch,
} from "@/lib/market/week";

/**
 * The Newsroom draft for one finished week of Puntr v the market. Written from the numbers alone, with no AI, so it can
 * say nothing the week's data doesn't. An admin reads it and publishes it.
 */
export interface WeekArticle {
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  seoTitle: string;
  seoDescription: string;
  tags: string[];
}

const NAME: Record<Caller, string> = {
  market: "the market",
  model: "Puntr's model",
  community: "the community",
};
const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);
const day = (d: string) => formatDayMonth(`${d}T12:00:00+02:00`, "long");
const list = (items: string[]) =>
  items.length < 2 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;

const called = (m: WeekMatch, side: Side | null) =>
  side === null ? "was split" : side === "draw" ? "said a draw" : `picked ${teamOf(m, side)}`;

function matchLine(m: WeekMatch): string {
  const right = SIDES_OF_THE_WEEK.filter((c) => wasRight(m, c));
  const calls = SIDES_OF_THE_WEEK.map((c) => `${NAME[c]} ${called(m, m[c])}`);
  const verdict =
    right.length === 0 ? "Nobody had it." : `${cap(list(right.map((c) => NAME[c])))} had it right.`;
  return `- **${m.home} ${m.home_score}-${m.away_score} ${m.away}:** ${cap(list(calls))}. ${verdict}`;
}

export function weekArticle(week: Week, number: number): WeekArticle {
  const winner = weekWinner(week);
  const from = day(week.start);
  const to = day(week.end);
  const headline =
    winner === "level"
      ? "nobody pulled ahead"
      : winner === "model"
        ? "Puntr's model called the week"
        : `${NAME[winner]} called the week`;
  const best =
    winner === "level" ? Math.max(...SIDES_OF_THE_WEEK.map((c) => week[c])) : week[winner];
  const split = disagreements(week).slice(0, 5);
  const missed = week.rows.filter((m) => SIDES_OF_THE_WEEK.every((c) => !wasRight(m, c)));
  const all = week.rows.filter((m) => SIDES_OF_THE_WEEK.every((c) => wasRight(m, c)));
  const scores = SIDES_OF_THE_WEEK.map(
    (c) => `- **${cap(NAME[c])}:** ${week[c]} of ${week.matches} right`,
  );

  const body = [
    winner === "level"
      ? `Week ${number} of Puntr v the market ran from ${from} to ${to}, and the best score of ${best} out of ${week.matches} was shared.`
      : `Week ${number} of Puntr v the market ran from ${from} to ${to}, and ${NAME[winner]} came out on top with ${best} of ${week.matches} results called right.`,
    "Every week we put three opinions next to each other on the same soccer matches: the market, Puntr's own model and the community. Each one gets a point for every result it calls right. That's the whole competition.",
    "## The score",
    "![The week's three scores on Puntr, one dot for each match](/newsroom/sections/puntr-v-the-market.png)",
    scores.join("\n"),
    `The community's calls this week came from ${week.members} ${week.members === 1 ? "pick" : "picks"} by members and ${week.ai} by Puntr's AI tipsters. When picks were level at the top, the community had no call on that match.`,
    ...(split.length > 0
      ? ["## Where they disagreed", split.map(matchLine).join("\n")]
      : [
          "## No arguments this week",
          "All three made the same call on every match, so there was nothing between them.",
        ]),
    "## What the week tells you",
    [
      all.length > 0
        ? `All three were right on ${all.length} of the ${week.matches} matches.`
        : "There wasn't one match that all three called right.",
      missed.length > 0
        ? `On ${missed.length}, nobody was, which is a good reminder that a favourite is not a certainty.`
        : "There was no match that all three got wrong.",
      "One week is a small sample, so we keep score every week and let the numbers build up.",
    ].join(" "),
    "![Comparing your own pick with the market on Puntr](/newsroom/sections/beat-the-market.png)",
    "## How it works",
    "The market's call is the result with the highest chance on Polymarket at kick-off. The model's call is the most likely result from Puntr's own ratings, before any market price. Only finished matches with a market price at kick-off and at least one community pick count.",
    "If you picked any of these matches, your own score is next to the market's on [Puntr v the market](/puntr-v-the-market). To see how the chances are moving before the next round, open [Market Moves](/market-moves).",
    "Polymarket has no part in this series and doesn't sponsor it. Puntr is free to play and doesn't take bets. 18+. If gambling stops being fun, call the free helpline on 0800 006 008.",
  ].join("\n\n");

  return {
    slug: `puntr-v-the-market-week-${week.start}`,
    title: `Puntr v the market, week ${number}: ${headline}`,
    excerpt: `${week.matches} matches, three opinions. ${SIDES_OF_THE_WEEK.map((c) => `${cap(NAME[c])} ${week[c]}`).join(", ")}.`,
    body,
    seoTitle: `Puntr v the market, week ${number}: who called it?`,
    seoDescription: `The market, Puntr's model and the community on the same ${week.matches} soccer matches from ${from} to ${to}. See who called the most results right.`,
    tags: ["puntr v the market", "soccer", "predictions"],
  };
}
