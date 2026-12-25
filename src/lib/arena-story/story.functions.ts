import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type Loose = {
  rpc: (
    fn: string,
    args?: Record<string, unknown>,
  ) => Promise<{ data: unknown; error: { message: string } | null }>;
};

/** Longer than an episode takes, short enough that a passed-on link soon stops working. */
const LINK_SECONDS = 2 * 60 * 60;

/**
 * Links to a run's pictures, voices and animated scenes, or the season's own pictures without a run. The database
 * decides which files this member may have: the free version never lists the full version's files.
 */
export const getStoryMedia = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => z.object({ run: z.string().uuid().nullable() }).parse(input))
  .handler(async ({ data, context }): Promise<Record<string, string>> => {
    const db = context.supabase as unknown as Loose;
    const { data: files, error } = await db.rpc("fantasy_story_files", { p_run: data.run });
    if (error) throw new Error(error.message);
    const list = Object.entries((files ?? {}) as Record<string, string>);
    if (!list.length) return {};
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: signed, error: failed } = await supabaseAdmin.storage
      .from("arena-story")
      .createSignedUrls(
        list.map(([, path]) => path),
        LINK_SECONDS,
      );
    // Pictures are extra: without them the episode still plays on the app's own drawings.
    if (failed) {
      console.error("arena story links failed", failed.message);
      return {};
    }
    const urls = new Map(signed.map((s) => [s.path, s.signedUrl]));
    return Object.fromEntries(
      list.flatMap(([key, path]) => {
        const url = urls.get(path);
        return url ? [[key, url]] : [];
      }),
    );
  });
