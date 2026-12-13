import { describe, expect, it } from "vitest";

import {
  chooseTakers,
  personasFor,
  pickRunHours,
  picksThisRun,
  takersPerFixture,
  usableChoices,
} from "./ai-picks";

const cites = [{ url: "https://www.a.com/x" }, { url: "https://b.com/y" }];
const answer = (choice: string, p: number) => ({ choice, probabilities: { [choice]: p } });

describe("AI picks", () => {
  it("needs two independent source domains", () => {
    const answers = { "1X2": answer("home", 0.7) };
    expect(usableChoices({ answers, citations: [cites[0], cites[0]] })).toEqual([]);
    expect(usableChoices({ answers, citations: cites })).toHaveLength(1);
  });
  it("drops weak, unknown and no_pick answers and keeps the two strongest", () => {
    const out = usableChoices({
      citations: cites,
      answers: {
        "1X2": answer("home", 0.6),
        OU25: answer("over", 0.95),
        BTTS: answer("yes", 0.7),
      },
    });
    expect(out.map((c) => [c.market, c.probability])).toEqual([
      ["1X2", 0.6],
      ["OU25", 0.9],
    ]);
    expect(
      usableChoices({
        citations: cites,
        answers: { "1X2": answer("home", 0.5), OU25: answer("no_pick", 0.9) },
      }),
    ).toEqual([]);
  });
  it("puts picks priced high enough to count on the board first", () => {
    const out = usableChoices({
      citations: cites,
      answers: { "1X2": answer("home", 0.8), BTTS: answer("yes", 0.6) },
    });
    expect(out[0]?.market).toBe("BTTS");
  });
  it("rotates the core personas", () => {
    expect(personasFor([1, 2, 3, 4], 0)).toEqual([1, 2]);
    expect(personasFor([1, 2, 3, 4], 1)).toEqual([3, 4]);
    expect(personasFor([1, 2, 3, 4], 2)).toEqual([1, 2]);
    expect(personasFor([], 1)).toEqual([]);
  });

  it("spreads 2 to 8 runs between 06:00 and 22:00 SAST", () => {
    expect(pickRunHours(2)).toEqual([6, 22]);
    expect(pickRunHours(8)).toHaveLength(8);
    expect(pickRunHours(8)[0]).toBe(6);
    expect(pickRunHours(8).at(-1)).toBe(22);
    expect(pickRunHours(20)).toHaveLength(8);
    expect(pickRunHours(0)).toEqual([6, 22]);
  });
  it("shares what is left of the daily cap over the remaining runs", () => {
    expect(picksThisRun(100, 0, 6, 2)).toBe(50);
    expect(picksThisRun(100, 50, 22, 2)).toBe(50);
    expect(picksThisRun(100, 0, 7, 2)).toBe(0);
    expect(picksThisRun(100, 120, 22, 2)).toBe(0);
  });
  it("puts more personas on a fixture when fixtures are scarce", () => {
    expect(takersPerFixture(13, 12)).toBe(2);
    expect(takersPerFixture(50, 5)).toBe(8);
    expect(takersPerFixture(0, 5)).toBe(0);
  });
  it("chooses followers of the competition first and never repeats a picker", () => {
    const people = [
      { key: "a", competitions: ["EPL"] },
      { key: "b", competitions: ["PSL"] },
      { key: "c", competitions: ["PSL"] },
    ];
    expect(chooseTakers(people, "PSL", new Set(["c"]), 2, 0).map((p) => p.key)).toEqual(["b", "a"]);
    expect(chooseTakers(people, "PSL", new Set(["a", "b", "c"]), 2, 0)).toEqual([]);
  });
});
