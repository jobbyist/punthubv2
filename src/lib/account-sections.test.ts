import { describe, expect, it } from "vitest";

import { isAccountSection, lastCalls, sectionForHash } from "./account-sections";
import { profileCompletion } from "./quests";

describe("account sections", () => {
  it("opens the right section for older links", () => {
    expect(sectionForHash("#identity")).toBe("identity");
    expect(sectionForHash("details")).toBe("profile");
    expect(sectionForHash("#invite")).toBeNull();
    expect(isAccountSection("alerts")).toBe(true);
    expect(isAccountSection("admin")).toBe(false);
    // Every checklist link into the account page must land on an open section.
    const { items } = profileCompletion({
      avatarUrl: null,
      displayName: null,
      details: null,
      emailConfirmed: false,
      hasMfa: false,
      identityVerified: false,
    });
    for (const i of items.filter((x) => x.href.includes("#")))
      expect(sectionForHash(i.href.split("#")[1]!), i.href).not.toBeNull();
  });
  it("reads the last calls oldest first", () => {
    expect(lastCalls("WWL")).toEqual({ marks: ["L", "W", "W"], right: 2, decided: 3 });
    expect(lastCalls("")).toEqual({ marks: [], right: 0, decided: 0 });
  });
});
