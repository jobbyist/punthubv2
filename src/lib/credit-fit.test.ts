import { describe, expect, it } from "vitest";

import { creditFit, FIT_MATCHES } from "./credit-fit";

describe("credit fit", () => {
  it("suggests a pack for light use and Pro for heavy use", () => {
    const [one, three, six, nine] = FIT_MATCHES.map(creditFit);
    expect(one).toMatchObject({ need: 17, weeks: 6 });
    expect(one!.pack?.credits).toBe(25);
    expect(three).toMatchObject({ need: 52, weeks: 5 });
    expect(three!.pack?.credits).toBe(65);
    expect(six).toMatchObject({ need: 104, pack: null, covered: true, inPacks: 89 });
    expect(nine).toMatchObject({ need: 156, pack: null, covered: false });
  });
});
