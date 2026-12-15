import { afterEach, describe, expect, it, vi } from "vitest";

import { EMAIL_QUOTA_REACHED, sendViaResend } from "./resend.server";

const brevoGranted = vi.hoisted(() => ({ value: true }));
vi.mock("@/lib/quota.server", () => ({
  // Resend's claim is always refused here; Brevo's follows brevoGranted.
  createQuotaClaim: async () => async (provider: string) => ({
    granted: provider === "brevo" ? brevoGranted.value : false,
    attemptId: "a",
  }),
}));

describe("sendViaResend", () => {
  afterEach(() => {
    brevoGranted.value = true;
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("switches to Brevo when the quota claim is refused", async () => {
    vi.stubEnv("RESEND_API_KEY", "test");
    vi.stubEnv("BREVO_API_KEY", "test");
    const fetchSpy = vi.fn().mockResolvedValue(new Response("{}", { status: 201 }));
    vi.stubGlobal("fetch", fetchSpy);
    const result = await sendViaResend({ to: "member@example.com" });
    expect(result.ok).toBe(true);
    expect(String(fetchSpy.mock.calls[0]?.[0])).toContain("api.brevo.com");
  });

  it("holds the email when Puntr's own Brevo cap is reached", async () => {
    brevoGranted.value = false;
    vi.stubEnv("RESEND_API_KEY", "test");
    vi.stubEnv("BREVO_API_KEY", "test");
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const result = await sendViaResend({ to: "member@example.com" });
    expect(result).toMatchObject({ ok: false, status: 429, body: EMAIL_QUOTA_REACHED });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("holds the email when Brevo refuses too", async () => {
    vi.stubEnv("RESEND_API_KEY", "test");
    vi.stubEnv("BREVO_API_KEY", "test");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("bad sender", { status: 400 })));
    const result = await sendViaResend({ to: "member@example.com" });
    expect(result).toMatchObject({ ok: false, status: 429, body: EMAIL_QUOTA_REACHED });
  });

  it("sends nothing when the quota claim is refused and Brevo is not set up", async () => {
    vi.stubEnv("BREVO_API_KEY", "");
    vi.stubEnv("RESEND_API_KEY", "test");
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const result = await sendViaResend({ to: "member@example.com" });
    expect(result).toMatchObject({ ok: false, status: 429, body: EMAIL_QUOTA_REACHED });
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
