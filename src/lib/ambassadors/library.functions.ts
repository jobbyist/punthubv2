import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { LIBRARY, personaliseCover, type CoverDetails } from "@/lib/ambassadors/library";

type Ctx = { supabase: unknown };
type Dash = { profile: CoverDetails } | null;

/**
 * Who may read the library: the signed-in ambassador (their own details) or an administrator previewing one.
 * Both database functions refuse everyone else, so nothing the browser sends chooses whose details are used.
 */
async function access(context: Ctx, preview: string | undefined): Promise<CoverDetails> {
  const db = context.supabase as SupabaseClient;
  const { data, error } = preview
    ? await db.rpc("admin_ambassador_preview", {
        p_ambassador: preview === "demo" ? null : preview,
      })
    : await db.rpc("my_ambassador_dashboard");
  const profile = (data as Dash)?.profile;
  if (error || !profile) throw new Error("Not available for this account.");
  return profile;
}

const previewId = z.union([z.literal("demo"), z.string().uuid()]).optional();

export const ambassadorLibraryList = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator(z.object({ preview: previewId }))
  .handler(async ({ context, data }) => {
    await access(context, data.preview);
    const { librarySizes } = await import("@/lib/ambassadors/library.server");
    return librarySizes();
  });

export const ambassadorLibraryFile = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator(z.object({ id: z.string().max(40), preview: previewId }))
  .handler(async ({ context, data }) => {
    const details = await access(context, data.preview);
    const item = LIBRARY.find((i) => i.id === data.id);
    if (!item) throw new Error("Unknown file.");
    const { libraryBytes } = await import("@/lib/ambassadors/library.server");
    let bytes: Uint8Array = await libraryBytes(item.file);
    if (item.personal === "cover") bytes = await personaliseCover(bytes, details);
    return {
      file: item.file,
      type: item.file.endsWith(".pdf") ? "application/pdf" : "image/png",
      base64: Buffer.from(bytes).toString("base64"),
    };
  });
