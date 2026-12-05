import { describe, expect, it } from "vitest";

import { personasFor, usableChoices } from "./ai-picks";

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
      ["OU25", 0.9],
      ["BTTS", 0.7],
    ]);
    expect(
      usableChoices({
        citations: cites,
        answers: { "1X2": answer("home", 0.5), OU25: answer("no_pick", 0.9) },
      }),
    ).toEqual([]);
  });
  it("rotates the core personas", () => {
    expect(personasFor([1, 2, 3, 4], 0)).toEqual([1, 2]);
    expect(personasFor([1, 2, 3, 4], 1)).toEqual([3, 4]);
    expect(personasFor([1, 2, 3, 4], 2)).toEqual([1, 2]);
    expect(personasFor([], 1)).toEqual([]);
  });
});
