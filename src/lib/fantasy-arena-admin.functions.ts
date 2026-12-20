import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { FANTASY_ARENA_DOCUMENT_CATEGORIES } from "@/lib/internal-documents";

type Ctx = { supabase: any; userId: string; claims: Record<string, unknown> };

async function adminStorage(context: Ctx) {
  const { data } = await context.supabase.rpc("is_admin");
  if (data !== true) return null;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin.storage.from("puntr-internal-documents");
}

/** Lists Fantasy Arena files only; all returned download URLs expire after five minutes. */
export const adminFantasyArenaDocumentsList = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const bucket = await adminStorage(context as Ctx);
    if (!bucket) return null;

    const perCategory = await Promise.all(
      FANTASY_ARENA_DOCUMENT_CATEGORIES.map(async ({ id }) => {
        const prefix = `fantasy-arena/${id}`;
        const { data, error } = await bucket.list(prefix, {
          limit: 200,
          sortBy: { column: "name", order: "asc" },
        });
        // Preserve the rest of the library if one category has a transient storage error.
        if (error) return [];

        return Promise.all(
          ((data ?? []) as any[])
            .filter((file) => file.id)
            .map(async (file) => {
              const path = `${prefix}/${file.name}`;
              const { data: signed } = await bucket.createSignedUrl(path, 300, {
                download: file.name,
              });
              return {
                category: id,
                path,
                file: file.name as string,
                createdAt: (file.created_at ?? null) as string | null,
                size: (file.metadata?.size ?? null) as number | null,
                url: (signed?.signedUrl ?? null) as string | null,
              };
            }),
        );
      }),
    );

    return perCategory.flat();
  });
