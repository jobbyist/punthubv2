import { describe, expect, it } from "vitest";

import { findDuplicateFixtures, type FixtureIdentity } from "./duplicates";

const row = (
  id: string,
  home: string,
  away: string,
  kickoffAt: string,
  competition = "Eredivisie",
  status = "scheduled",
): FixtureIdentity => ({ id, competition, home, away, kickoffAt, status });

describe("findDuplicateFixtures", () => {
  it("finds the AZ and Dundee United duplicates from 19 Dec 2026", () => {
    const groups = findDuplicateFixtures([
      row("a", "Excelsior", "AZ Alkmaar", "2026-12-19T15:30:00Z", "Eredivisie", "finished"),
      row("b", "Excelsior", "AZ", "2026-12-19T15:30:00Z"),
      row("c", "Dundee United", "Kilmarnock", "2026-12-19T15:00:00Z", "Scottish Premiership"),
      row("d", "Dundee Utd", "Kilmarnock", "2026-12-19T15:00:00Z", "Scottish Premiership"),
      row("e", "Motherwell", "Dundee", "2026-12-19T15:00:00Z", "Scottish Premiership"),
    ]);
    expect(groups.map((g) => g.fixtures.map((f) => f.id).sort())).toEqual([
      ["a", "b"],
      ["c", "d"],
    ]);
  });

  it("does not merge a home and away fixture between the same clubs or different days", () => {
    expect(
      findDuplicateFixtures([
        row("a", "Chiefs", "Pirates", "2026-12-12T15:00:00Z", "Carling Knockout"),
        row("b", "Pirates", "Chiefs", "2026-12-12T15:00:00Z", "Carling Knockout"),
        row("c", "Chiefs", "Pirates", "2027-01-20T15:00:00Z", "Carling Knockout"),
      ]),
    ).toEqual([]);
  });

  it("does not treat different clubs that share a first word as duplicates", () => {
    expect(
      findDuplicateFixtures([
        row("a", "Al Ahli", "Al Taawoun", "2026-12-04T17:30:00Z", "Saudi Pro League"),
        row("b", "Al Ittihad", "Al Khaleej", "2026-12-04T17:30:00Z", "Saudi Pro League"),
      ]),
    ).toEqual([]);
  });
});
