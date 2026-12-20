import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { FANTASY_ARENA_DOCUMENT_CATEGORIES } from "@/lib/internal-documents";

type Ctx = { supabase: any; userId: string; claims: Record<string, unknown> };
type DeleteResult = { ok: true } | { ok: false; message: string };

const PUBLIC_BUCKET = "puntr-fantasy-arena-public";
const PRIVATE_BUCKET = "puntr-internal-documents";
const PREFIX = "fantasy-arena";

async function adminClient(context: Ctx) {
  const { data } = await context.supabase.rpc("is_admin");
  if (data !== true) return null;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/** Lists public Fantasy Arena files and any legacy private files awaiting publication. */
export const adminFantasyArenaDocumentsList = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const client = await adminClient(context as Ctx);
    if (!client) return null;

    const perCategory = await Promise.all(
      FANTASY_ARENA_DOCUMENT_CATEGORIES.map(async ({ id }) => {
        const pathPrefix = `${PREFIX}/${id}`;
        const [publicResult, privateResult] = await Promise.all([
          client.storage.from(PUBLIC_BUCKET).list(pathPrefix, {
            limit: 200,
            sortBy: { column: "name", order: "asc" },
          }),
          client.storage.from(PRIVATE_BUCKET).list(pathPrefix, {
            limit: 200,
            sortBy: { column: "name", order: "asc" },
          }),
        ]);

        const publicFiles = await Promise.all(
          ((publicResult.data ?? []) as any[])
            .filter((file) => file.id)
            .map((file) => {
              const path = `${pathPrefix}/${file.name}`;
              const { data } = client.storage.from(PUBLIC_BUCKET).getPublicUrl(path);
              return {
                category: id,
                path,
                file: file.name as string,
                createdAt: (file.created_at ?? null) as string | null,
                size: (file.metadata?.size ?? null) as number | null,
                url: data.publicUrl,
                visibility: "public" as const,
              };
            }),
        );

        const privateFiles = await Promise.all(
          ((privateResult.data ?? []) as any[])
            .filter((file) => file.id)
            .map(async (file) => {
              const path = `${pathPrefix}/${file.name}`;
              const { data: signed } = await client.storage.from(PRIVATE_BUCKET).createSignedUrl(path, 300, {
                download: file.name,
              });
              return {
                category: id,
                path,
                file: file.name as string,
                createdAt: (file.created_at ?? null) as string | null,
                size: (file.metadata?.size ?? null) as number | null,
                url: signed?.signedUrl ?? null,
                visibility: "private" as const,
              };
            }),
        );

        return [...publicFiles, ...privateFiles];
      }),
    );

    return perCategory.flat();
  });

/** Copies legacy private Fantasy Arena documents into the public-only project bucket. */
export const adminPublishExistingFantasyArenaDocuments = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const client = await adminClient(context as Ctx);
    if (!client) return { ok: false as const, message: "Admin only." };

    let published = 0;
    let skipped = 0;
    let failed = 0;

    for (const { id } of FANTASY_ARENA_DOCUMENT_CATEGORIES) {
      const pathPrefix = `${PREFIX}/${id}`;
      const { data: files, error } = await client.storage.from(PRIVATE_BUCKET).list(pathPrefix, {
        limit: 200,
        sortBy: { column: "name", order: "asc" },
      });
      if (error) {
        failed += 1;
        continue;
      }

      const { data: existing } = await client.storage.from(PUBLIC_BUCKET).list(pathPrefix, { limit: 200 });
      const existingNames = new Set((existing ?? []).map((file: any) => file.name));

      for (const file of (files ?? []) as any[]) {
        if (!file.id) continue;
        if (existingNames.has(file.name)) {
          skipped += 1;
          continue;
        }
        const path = `${pathPrefix}/${file.name}`;
        const { data: blob, error: downloadError } = await client.storage.from(PRIVATE_BUCKET).download(path);
        if (downloadError || !blob) {
          failed += 1;
          continue;
        }
        const { error: uploadError } = await client.storage.from(PUBLIC_BUCKET).upload(path, blob, {
          upsert: false,
          contentType: file.metadata?.mimetype ?? "application/octet-stream",
        });
        if (uploadError) failed += 1;
        else published += 1;
      }
    }

    return { ok: failed === 0, published, skipped, failed };
  });

/** Deletes a Fantasy Arena object from the selected bucket after an admin check. */
export const adminDeleteFantasyArenaDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((value: unknown) => {
    const input = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
    const bucket = input.bucket;
    const path = input.path;
    const allowedBuckets = [PUBLIC_BUCKET, PRIVATE_BUCKET];
    const validCategory = FANTASY_ARENA_DOCUMENT_CATEGORIES.some(({ id }) =>
      typeof path === "string" && path.startsWith(`${PREFIX}/${id}/`),
    );
    if (!allowedBuckets.includes(String(bucket)) || typeof path !== "string" ||
        path.length > 500 || path.includes("..") || !validCategory) {
      throw new Error("Invalid Fantasy Arena document path.");
    }
    return { bucket: String(bucket), path };
  })
  .handler(async ({ data, context }): Promise<DeleteResult> => {
    const client = await adminClient(context as Ctx);
    if (!client) return { ok: false, message: "Admin only." };
    const { error } = await client.storage.from(data.bucket).remove([data.path]);
    return error ? { ok: false, message: "Delete failed." } : { ok: true };
  });
