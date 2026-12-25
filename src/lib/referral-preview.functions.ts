import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { supabaseAdmin } from "@/integrations/supabase/client.server";

export type ReferralPreview = {
  code: string;
  valid: boolean;
  referrerUsername?: string | null;
  isAmbassador?: boolean;
};

const referralPreviewInput = z.object({ ref: z.string().trim().min(4).max(32) });
const CACHE_TTL_MS = 60_000;
const previewCache = new Map<string, { expiresAt: number; value: ReferralPreview }>();

/** Resolves only public referral metadata; failures deliberately degrade to a generic invitation. */
export const getReferralPreview = createServerFn({ method: "GET" })
  .validator((input: unknown) => referralPreviewInput.parse(input))
  .handler(async ({ data }): Promise<ReferralPreview> => {
    const code = data.ref.trim();
    const cached = previewCache.get(code);
    if (cached && cached.expiresAt > Date.now()) return cached.value;

    const fallback: ReferralPreview = { code, valid: false };
    try {
      const { data: profile, error: profileError } = await supabaseAdmin
        .from("profiles")
        .select("username")
        .eq("referral_code", code)
        .eq("is_banned", false)
        .maybeSingle();

      if (!profileError && profile) {
        const value: ReferralPreview = {
          code,
          valid: true,
          referrerUsername: profile.username ?? null,
          isAmbassador: false,
        };
        previewCache.set(code, { value, expiresAt: Date.now() + CACHE_TTL_MS });
        return value;
      }

      const { data: ambassador, error: ambassadorError } = await supabaseAdmin
        .from("marketing_ambassadors")
        .select("referral_code")
        .ilike("referral_code", code)
        .maybeSingle();

      const value: ReferralPreview =
        !ambassadorError && ambassador
          ? { code, valid: true, referrerUsername: null, isAmbassador: true }
          : fallback;
      previewCache.set(code, { value, expiresAt: Date.now() + CACHE_TTL_MS });
      return value;
    } catch {
      return fallback;
    }
  });
