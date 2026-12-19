import { describe, expect, it } from "vitest";

import { INVITATION_ERROR_CODES, invitationErrorCode } from "@/lib/invitations";
import enLeagues from "@/locales/en-ZA/leagues.json";
import afLeagues from "@/locales/af/leagues.json";

describe("invitationErrorCode", () => {
  it("maps database errors to a code", () => {
    expect(invitationErrorCode("not_following")).toBe("not_following");
    expect(invitationErrorCode("ERROR: limit_daily_invites")).toBe("limit_daily_invites");
    expect(invitationErrorCode("boom")).toBe("generic");
    expect(invitationErrorCode(undefined)).toBe("generic");
  });

  it("has copy for every code in both languages", () => {
    for (const locale of [enLeagues, afLeagues]) {
      const errors = locale.invitations.error as Record<string, string>;
      expect(errors["generic"]).toBeTruthy();
      for (const code of INVITATION_ERROR_CODES) expect(errors[code], code).toBeTruthy();
    }
  });
});
