import { describe, expect, it, vi } from "vitest";

import { runCompleteSignup, signupSchema, type SignupDeps } from "./accounts.logic";

const NOW = new Date("2026-10-30T10:00:00Z");
const base = {
  username: "tip_one",
  dateOfBirth: "1990-04-12",
  language: "en-ZA" as const,
  firstName: "Thandi",
  lastName: "Nkosi",
  phone: "",
  marketingEmail: false,
  marketingWhatsapp: false,
  ref: null,
};

function deps(
  overrides: Partial<SignupDeps> = {},
): SignupDeps & { rpc: ReturnType<typeof vi.fn>; flagUnderage: ReturnType<typeof vi.fn> } {
  return {
    now: NOW,
    rpc: vi.fn().mockResolvedValue({ data: 23, error: null }),
    flagUnderage: vi.fn().mockResolvedValue(undefined),
    saveDetails: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  } as never;
}

describe("runCompleteSignup", () => {
  it("returns the founding number on success and passes choices through", async () => {
    const d = deps();
    const out = await runCompleteSignup({ ...base, marketingEmail: true, ref: "abc123" }, d);
    expect(out).toEqual({ ok: true, foundingNumber: 23 });
    expect(d.rpc).toHaveBeenCalledWith("complete_signup", {
      p_username: "tip_one",
      p_birth_year: 1990,
      p_language: "en-ZA",
      p_marketing_email: true,
      p_marketing_whatsapp: false,
      p_ref: "abc123",
    });
    expect(d.flagUnderage).not.toHaveBeenCalled();
  });

  it("returns a null founding number once spots are full", async () => {
    const d = deps({ rpc: vi.fn().mockResolvedValue({ data: null, error: null }) } as never);
    expect(await runCompleteSignup(base, d)).toEqual({ ok: true, foundingNumber: null });
  });

  it("blocks under 18 before any write and flags the sign-in", async () => {
    const d = deps();
    const out = await runCompleteSignup({ ...base, dateOfBirth: "2012-01-01" }, d);
    expect(out).toEqual({ ok: false, code: "under_18" });
    expect(d.rpc).not.toHaveBeenCalled();
    expect(d.saveDetails).not.toHaveBeenCalled();
    expect(d.flagUnderage).toHaveBeenCalledTimes(1);
  });

  it("judges age on the full date of birth", async () => {
    const d = deps();
    expect((await runCompleteSignup({ ...base, dateOfBirth: "2008-10-30" }, d)).ok).toBe(true);
    expect((await runCompleteSignup({ ...base, dateOfBirth: "2008-10-31" }, d)).ok).toBe(false);
    expect(d.saveDetails).toHaveBeenCalledWith({
      date_of_birth: "2008-10-30",
      first_name: "Thandi",
      last_name: "Nkosi",
      phone: null,
    });
  });

  it("also flags when the database reports under_18", async () => {
    const d = deps({
      rpc: vi.fn().mockResolvedValue({ data: null, error: { message: "under_18" } }),
    } as never);
    expect(await runCompleteSignup(base, d)).toEqual({ ok: false, code: "under_18" });
    expect(d.flagUnderage).toHaveBeenCalledTimes(1);
  });

  it.each(["username_taken", "invalid_username", "already_has_profile"] as const)(
    "maps %s",
    async (code) => {
      const d = deps({
        rpc: vi.fn().mockResolvedValue({ data: null, error: { message: code } }),
      } as never);
      expect(await runCompleteSignup(base, d)).toEqual({ ok: false, code });
      expect(d.flagUnderage).not.toHaveBeenCalled();
    },
  );

  it("hides unknown database errors behind a generic code", async () => {
    const d = deps({
      rpc: vi.fn().mockResolvedValue({ data: null, error: { message: "boom: secret detail" } }),
    } as never);
    expect(await runCompleteSignup(base, d)).toEqual({ ok: false, code: "error" });
  });
});

describe("signupSchema", () => {
  it("lower-cases and trims the username", () => {
    expect(signupSchema.parse({ ...base, username: "  Tip_One " }).username).toBe("tip_one");
  });
  it("allows a blank or omitted username for database assignment", () => {
    expect(signupSchema.parse({ ...base, username: "" }).username).toBe("");
    const { username: _username, ...withoutUsername } = base;
    expect(signupSchema.parse(withoutUsername).username).toBe("");
  });
  it("rejects bad usernames, dates and languages", () => {
    expect(() => signupSchema.parse({ ...base, username: "a b" })).toThrow();
    expect(() => signupSchema.parse({ ...base, username: "ab" })).toThrow();
    expect(() => signupSchema.parse({ ...base, dateOfBirth: "1990-02-30" })).toThrow();
    expect(() => signupSchema.parse({ ...base, language: "fr" })).toThrow();
  });
});
