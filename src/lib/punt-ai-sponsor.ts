import type { AdCreative } from "@/lib/ads";

export const PUNT_AI_SPONSOR_PLACEMENT = "punt-ai-chat";
/** Never in the chat (owner, 5 December 2026). */
const EXCLUDED = new Set(["1xbet"]);

/** Only a creative approved for the chat by name. Unlike other slots, "every placement" does not count. */
export function chatCreatives(creatives: AdCreative[]): AdCreative[] {
  return creatives.filter(
    (c) =>
      c.placements.includes(PUNT_AI_SPONSOR_PLACEMENT) &&
      !EXCLUDED.has((c.partner_slug ?? "").toLowerCase()) &&
      !/1xbet/i.test(c.partner_name),
  );
}
