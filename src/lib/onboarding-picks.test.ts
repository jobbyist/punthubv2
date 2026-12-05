import { describe, expect, it } from "vitest";

import { bookmakerBySlug } from "@/lib/bookmaker-directory";
import { createdAfterRequirement } from "@/lib/onboarding";
import { FEATURED_BOOKMAKERS } from "@/lib/onboarding-picks";
import { isValidPhone } from "@/lib/phone";

describe("sign-up shortlists and rules", () => {
  it("only offers bookmakers that are in the directory", () => {
    for (const slug of FEATURED_BOOKMAKERS) expect(bookmakerBySlug(slug), slug).toBeTruthy();
  });
  it("requires favourites only from accounts created after the change", () => {
    expect(createdAfterRequirement("2026-12-01T10:00:00Z")).toBe(false);
    expect(createdAfterRequirement("2026-12-06T10:00:00Z")).toBe(true);
    expect(createdAfterRequirement(null)).toBe(false);
  });
  it("accepts phone numbers the database accepts", () => {
    expect(isValidPhone("+27 82 123 4567")).toBe(true);
    expect(isValidPhone("082-123")).toBe(false);
  });
});
