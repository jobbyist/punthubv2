import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type Loose = {
  rpc: (
    fn: string,
    args?: Record<string, unknown>,
  ) => Promise<{ data: unknown; error: { message: string } | null }>;
};

/** Long enough to load, too short to pass on. */
const LINK_SECONDS = 120;

/** Links to the scrambled pictures of some cards. The database decides whether this member may see cards at all. */
export const getCardArt = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) =>
    z
      .object({
        cards: z
          .array(z.string().regex(/^[a-z0-9-]{1,40}$/))
          .min(1)
          .max(40),
        size: z.enum(["still", "card", "flat"]),
      })
      .parse(input),
  )
  .handler(async ({ data, context }): Promise<Record<string, string>> => {
    const db = context.supabase as unknown as Loose;
    const { data: art, error } = await db.rpc("fantasy_card_art", { p_cards: data.cards });
    if (error) throw new Error(error.message);
    const list = Object.entries((art ?? {}) as Record<string, string>).map(
      ([slug, folder]) => [slug, `${folder}/${data.size}.bin`] as const,
    );
    if (!list.length) return {};
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: signed, error: failed } = await supabaseAdmin.storage
      .from("arena-cards")
      .createSignedUrls(
        list.map(([, path]) => path),
        LINK_SECONDS,
      );
    if (failed) throw new Error("The card pictures could not be opened.");
    const urls = new Map(signed.map((s) => [s.path, s.signedUrl]));
    return Object.fromEntries(
      list.flatMap(([slug, path]) => {
        const url = urls.get(path);
        return url ? [[slug, url]] : [];
      }),
    );
  });
