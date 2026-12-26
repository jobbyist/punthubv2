import type { User } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";

import { isRepeat, sameMember, SESSION_REREAD_MS } from "./session-repeats";

const member = (extra: Partial<User> = {}): User =>
  ({
    id: "11111111-1111-4111-8111-111111111111",
    aud: "authenticated",
    app_metadata: { provider: "email" },
    user_metadata: { a: 1, b: 2 },
    created_at: "2026-12-01T00:00:00Z",
    updated_at: "2026-12-26T00:00:00Z",
    ...extra,
  }) as User;

describe("isRepeat", () => {
  const known = { user: member(), at: 1_000 };

  it("ignores the same member announced again, on opening, returning or renewing", () => {
    const again = member({ updated_at: "2026-12-26T01:00:00Z", user_metadata: { b: 2, a: 1 } });
    for (const event of [null, "INITIAL_SESSION", "SIGNED_IN", "TOKEN_REFRESHED"] as const)
      expect(isRepeat(known, again, event, 2_000)).toBe(true);
  });

  it("brings the page up to date again after a few minutes", () => {
    expect(isRepeat(known, member(), "SIGNED_IN", 1_000 + SESSION_REREAD_MS)).toBe(false);
  });

  it("never ignores another member, signing out, or a first sign-in", () => {
    expect(isRepeat(known, member({ id: "other" }), "SIGNED_IN", 2_000)).toBe(false);
    expect(isRepeat(known, null, "SIGNED_OUT", 2_000)).toBe(false);
    expect(isRepeat({ user: null, at: 1_000 }, member(), "SIGNED_IN", 2_000)).toBe(false);
  });

  it("never ignores a change to the member or a finished two-step check", () => {
    const confirmed = member({ email_confirmed_at: "2026-12-26T01:00:00Z" });
    expect(sameMember(member(), confirmed)).toBe(false);
    expect(isRepeat(known, confirmed, "TOKEN_REFRESHED", 2_000)).toBe(false);
    expect(isRepeat(known, member(), "USER_UPDATED", 2_000)).toBe(false);
    expect(isRepeat(known, member(), "MFA_CHALLENGE_VERIFIED", 2_000)).toBe(false);
  });
});
