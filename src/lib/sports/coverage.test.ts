import { describe, expect, it } from "vitest";

import { PFIE_SOURCES } from "@/lib/pfie/provider";
import { STANDINGS_LAUNCH_KEYS } from "@/lib/pfie/standings";

import { competitions } from "./competitions";
import {
  competitionsIn,
  coverageKeyFor,
  coveredSoccerCompetitions,
  isCoveredCompetition,
  isNewCompetition,
  SOCCER_PHASE,
  soccerCoverage,
} from "./coverage";

describe("football coverage registry", () => {
  it("gives every football competition a phase", () => {
    for (const c of competitions.filter((x) => x.sport === "soccer"))
      expect(SOCCER_PHASE[c.key], c.key).toBeDefined();
  });

  it("keeps the launch set equal to the launch standings set, in order", () => {
    expect(competitionsIn("launch", Date.parse("2026-12-10T12:00:00+02:00"))).toEqual([
      ...STANDINGS_LAUNCH_KEYS,
    ]);
  });

  it("adds the Carling Knockout on 11 December", () => {
    expect(competitionsIn("launch", Date.parse("2026-12-11T00:00:00+02:00"))).toContain(
      "carling-ko",
    );
  });

  it("marks a competition as read by PFIE exactly when it has PFIE sources", () => {
    for (const c of soccerCoverage()) expect(c.fixtures, c.key).toBe(Boolean(PFIE_SOURCES[c.key]));
  });

  it("still covers the 25 leagues and cups the homepage, How it works and roadmap promise", () => {
    // Copy says "more than 25": change it on all three pages if this ever fails (owner rule, 25 Dec 2026).
    expect(
      coveredSoccerCompetitions(Date.parse("2026-12-25T12:00:00+02:00")).length,
    ).toBeGreaterThan(25);
  });

  it("lists phases in order: launch, post-launch, planned", () => {
    const phases = soccerCoverage().map((c) => c.phase);
    const firstPost = phases.indexOf("post-launch");
    const firstPlanned = phases.indexOf("planned");
    expect(phases.slice(0, firstPost).every((p) => p === "launch")).toBe(true);
    const postEnd = firstPlanned === -1 ? phases.length : firstPlanned;
    expect(phases.slice(firstPost, postEnd).every((p) => p === "post-launch")).toBe(true);
    expect(phases.slice(postEnd).every((p) => p === "planned")).toBe(true);
  });

  it("maps stored competition names back to keys", () => {
    expect(coverageKeyFor("Betway Premiership")).toBe("psl");
    expect(coverageKeyFor("United Rugby Championship")).toBeNull();
    expect(coverageKeyFor("Unknown Cup")).toBeNull();
  });

  it("lists every league added on 19 December as covered and new for 30 days", () => {
    const added = [
      "scottish-prem",
      "super-lig",
      "belgian-pro",
      "copa-del-rey",
      "coppa-italia",
      "dfb-pokal",
      "coupe-de-france",
    ];
    const day = Date.parse("2026-12-19T10:00:00+02:00");
    const covered = coveredSoccerCompetitions(day).map((c) => c.key);
    for (const key of added) {
      expect(covered).toContain(key);
      expect(isNewCompetition(key, day)).toBe(true);
      expect(isNewCompetition(key, Date.parse("2027-01-20T10:00:00+02:00"))).toBe(false);
    }
    expect(isNewCompetition("epl", day)).toBe(false);
    expect(
      coveredSoccerCompetitions(day)
        .filter((c) => c.isNew)
        .map((c) => c.key),
    ).toEqual(added);
  });

  it("leaves planned competitions out of the covered list, launch ones first", () => {
    const covered = coveredSoccerCompetitions(Date.parse("2026-12-19T10:00:00+02:00"));
    expect(covered.some((c) => c.phase === "planned")).toBe(false);
    const firstAdded = covered.findIndex((c) => c.phase === "post-launch");
    expect(covered.slice(0, firstAdded).every((c) => c.phase === "launch")).toBe(true);
    expect(isCoveredCompetition("Süper Lig")).toBe(true);
    expect(isCoveredCompetition("MTN8")).toBe(false);
    expect(isCoveredCompetition("Some Other League")).toBe(false);
  });
});
