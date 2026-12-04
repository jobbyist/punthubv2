import { afterEach, describe, expect, it, vi } from "vitest";

import { EMAIL_QUOTA_REACHED, sendViaResend } from "./resend.server";

vi.mock("@/lib/quota.server", () => ({
  createQuotaClaim: async () => async () => ({ granted: false, attemptId: "a" }),
}));

describe("sendViaResend", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("sends nothing when the quota claim is refused", async () => {
    vi.stubEnv("RESEND_API_KEY", "test");
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const result = await sendViaResend({ to: "member@example.com" });
    expect(result).toMatchObject({ ok: false, status: 429, body: EMAIL_QUOTA_REACHED });
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
