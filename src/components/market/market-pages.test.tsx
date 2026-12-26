import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <a className={className}>{children}</a>
  ),
}));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, values?: Record<string, unknown>) =>
      values ? `${key} ${Object.values(values).join(" ")}` : key,
    i18n: { language: "en-ZA" },
  }),
}));

import { listMoves, type MatchMoves } from "@/lib/market/moves";
import type { Week } from "@/lib/market/week";

import { MoveCard } from "./move-card";
import { MoveChart } from "./move-chart";
import { ExamplePanel, RecordPanel } from "./record-panel";
import { WeekDots } from "./week-dots";

const NOW = Date.parse("2026-12-26T10:00:00Z");
const at = (hoursAgo: number) => NOW / 1000 - hoursAgo * 3600;
const match: MatchMoves = {
  id: "f1",
  competition: "Premier League",
  home: "Marula Stars",
  away: "Savanna Town",
  kickoff_at: "2026-12-27T14:30:00Z",
  series: [
    [at(90), 41.5, 28, 30.5],
    [at(20), 45.2, 27, 27.8],
  ],
  own: [44, 28, 28],
  crowd: { home: 6, draw: 0, away: 1, members: 2, ai: 5 },
};
const move = listMoves([match], "open", NOW)[0]!;

describe("market pieces draw", () => {
  it("shows the shift, Puntr's own number and who picked", () => {
    const html = renderToStaticMarkup(<MoveCard move={move} />);
    expect(html).toContain("Marula Stars v Savanna Town");
    expect(html).toContain("up 3");
    expect(html).toContain("44%");
    // Members and AI tipsters are always counted apart.
    expect(html).toContain("moves.card.members 2");
    expect(html).toContain("moves.card.ai 5");
  });
  it("draws a match without picks or a model price", () => {
    const quiet = { ...match, own: null, crowd: { home: 0, draw: 0, away: 0, members: 0, ai: 0 } };
    const html = renderToStaticMarkup(<MoveCard move={{ ...move, match: quiet, own: null }} />);
    expect(html).toContain("moves.card.noPicks");
    expect(html).toContain("moves.card.ownNone");
  });
  it("draws the chart without broken numbers, even from one stored price", () => {
    for (const series of [match.series, match.series.slice(0, 1)]) {
      const html = renderToStaticMarkup(
        <MoveChart move={{ ...move, match: { ...match, series } }} now={NOW} />,
      );
      expect(html).not.toContain("NaN");
      expect(html).not.toContain("Infinity");
    }
  });
  it("draws a record with bars up and down, and an example that says it is one", () => {
    const html = renderToStaticMarkup(
      <RecordPanel calls={[{ points: 3 }, { points: -2 }, { points: 0 }]} />,
    );
    expect(html).toContain("+3");
    expect(html).toContain("−2");
    expect(renderToStaticMarkup(<ExamplePanel />)).toContain("beat.example.label");
  });
  it("gives each side one dot a match", () => {
    const week = {
      matches: 2,
      market: 1,
      model: 2,
      community: 0,
      rows: [
        { id: "a", result: "home", market: "home", model: "home", community: null },
        { id: "b", result: "away", market: "home", model: "away", community: "home" },
      ],
    } as unknown as Week;
    const html = renderToStaticMarkup(<WeekDots week={week} />);
    expect(html.match(/size-\[17px\]/g)).toHaveLength(6);
    expect(html.match(/bg-volt/g)).toHaveLength(3);
  });
});
