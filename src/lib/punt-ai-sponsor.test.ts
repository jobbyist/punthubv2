import { describe, expect, it } from "vitest";

import type { AdCreative } from "@/lib/ads";
import { chatCreatives } from "@/lib/punt-ai-sponsor";

const creative = (partner: string, placements: string[]) =>
  ({ partner_name: partner, partner_slug: partner.toLowerCase(), placements }) as AdCreative;

describe("PUNT AI sponsored cards", () => {
  it("needs a creative approved for the chat and never shows 1xBet", () => {
    const picked = chatCreatives([
      creative("Hollywoodbets", []),
      creative("Hollywoodbets", ["teams-grid"]),
      creative("1xBet", ["punt-ai-chat"]),
      creative("Hollywoodbets", ["punt-ai-chat"]),
    ]);
    expect(picked).toHaveLength(1);
  });
});
