import { describe, expect, it } from "vitest";

import { cardText, clip } from "./league-card.server";

describe("league invite preview card", () => {
  it("says a moved pool has moved and shows joined of expected", () => {
    const t = cardText({
      name: "Office Pool",
      captain: "thabo",
      members: 6,
      expected: 20,
      moved: true,
    });
    expect(t.kicker).toBe("OUR POOL HAS MOVED TO PUNTR");
    expect(t.sub).toBe("Captain @thabo · 6 of about 20 joined");
  });

  it("uses the ordinary invite wording for other leagues", () => {
    const t = cardText({
      name: "Mates",
      captain: "sipho",
      members: 2,
      expected: null,
      moved: false,
    });
    expect(t.kicker).toBe("YOU'RE INVITED TO A MINI-LEAGUE");
    expect(t.sub).toBe("Captain @sipho · 2 members so far");
  });

  it("shows no count until someone other than the captain joins", () => {
    const base = { name: "Mates", captain: "sipho", members: 1 };
    expect(cardText({ ...base, expected: null, moved: false }).sub).toBe("Captain @sipho");
    expect(cardText({ ...base, expected: 20, moved: true }).sub).toBe("Captain @sipho");
  });

  it("never implies profit", () => {
    const t = cardText({ name: "X League", captain: "a", members: 3, expected: 30, moved: true });
    const all = Object.values(t).join(" ").toLowerCase();
    for (const banned of ["earn", "win money", "sure", "guaranteed", "value bet", "#1"]) {
      expect(all).not.toContain(banned);
    }
  });

  it("clips long names", () => {
    expect(clip("a".repeat(40), 30)).toHaveLength(30);
    expect(clip("  Office Pool  ", 30)).toBe("Office Pool");
  });
});
