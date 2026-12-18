import { describe, expect, it } from "vitest";

import { isSowetoDerby, pinPslFirst, pslFlags } from "./flags";

const fx = (competition: string, home: string, away: string, kickoff_at: string) => ({
  competition,
  home,
  away,
  kickoff_at,
});

describe("psl flags", () => {
  it("spots the Soweto derby either way round", () => {
    expect(isSowetoDerby("Kaizer Chiefs", "Orlando Pirates")).toBe(true);
    expect(isSowetoDerby("Orlando Pirates", "Kaizer Chiefs")).toBe(true);
    expect(isSowetoDerby("Kaizer Chiefs", "Mamelodi Sundowns")).toBe(false);
  });
  it("adds derby week only for the derby inside 6 to 13 March 2027", () => {
    const d = fx("Betway Premiership", "Kaizer Chiefs", "Orlando Pirates", "2027-03-13T15:30:00Z");
    expect(pslFlags(d)).toEqual(["soweto-derby", "derby-week"]);
    expect(pslFlags({ ...d, kickoff_at: "2027-04-13T15:30:00Z" })).toEqual(["soweto-derby"]);
    expect(pslFlags(fx("Betway Premiership", "Sundowns", "x", "2027-03-10T15:30:00Z"))).toEqual([]);
  });
  it("flags big clubs and the 22 May finale", () => {
    expect(
      pslFlags(fx("Betway Premiership", "Mamelodi Sundowns", "Siwelele", "2026-12-20T13:30:00Z")),
    ).toEqual(["big-club"]);
    expect(
      pslFlags(fx("Betway Premiership", "Siwelele", "Durban City", "2027-05-22T13:30:00Z")),
    ).toEqual(["finale"]);
  });
  it("pins PSL first within a day without dropping or reordering days", () => {
    const list = [
      fx("Premier League", "A", "B", "2026-12-20T12:00:00Z"),
      fx("Betway Premiership", "Siwelele", "Durban City", "2026-12-20T13:30:00Z"),
      fx("Betway Premiership", "Kaizer Chiefs", "TS Galaxy", "2026-12-20T15:30:00Z"),
      fx("Betway Premiership", "Z", "Y", "2026-12-21T09:00:00Z"),
    ];
    const out = pinPslFirst(list);
    expect(out.map((f) => f.home)).toEqual(["Kaizer Chiefs", "Siwelele", "A", "Z"]);
    expect(out).toHaveLength(4);
  });
});

import enMatch from "@/locales/en-ZA/match.json";
import afMatch from "@/locales/af/match.json";
import { PSL_FLAG_KEYS } from "@/components/psl/flag-badges";

describe("psl flag copy", () => {
  it("has en-ZA and af copy for every flag key", () => {
    for (const k of PSL_FLAG_KEYS) {
      expect((enMatch.flags as Record<string, string>)[k]).toBeTruthy();
      expect((afMatch.flags as Record<string, string>)[k]).toBeTruthy();
    }
  });
});
