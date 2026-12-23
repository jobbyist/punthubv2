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

/** Read every page so large document categories are never silently truncated. */
async function listAllStorageFiles(client: any, bucket: string, prefix: string) {
  const pageSize = 200;
  const all: any[] = [];
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await client.storage.from(bucket).list(prefix, {
      limit: pageSize,
      offset,
      sortBy: { column: "name", order: "asc" },
    });
    if (error) return { data: null, error };
    const page = (data ?? []) as any[];
    all.push(...page);
    if (page.length < pageSize) return { data: all, error: null };
  }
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
          listAllStorageFiles(client, PUBLIC_BUCKET, pathPrefix),
          listAllStorageFiles(client, PRIVATE_BUCKET, pathPrefix),
        ]);

        if (publicResult.error || privateResult.error) {
          throw new Error("Could not list Fantasy Arena documents.");
        }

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
              const { data: signed } = await client.storage
                .from(PRIVATE_BUCKET)
                .createSignedUrl(path, 300, {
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
      const { data: files, error } = await listAllStorageFiles(client, PRIVATE_BUCKET, pathPrefix);
      if (error) {
        failed += 1;
        continue;
      }

      const { data: existing, error: existingError } = await listAllStorageFiles(
        client,
        PUBLIC_BUCKET,
        pathPrefix,
      );
      if (existingError) {
        failed += 1;
        continue;
      }
      const existingNames = new Set((existing ?? []).map((file: any) => file.name));

      for (const file of (files ?? []) as any[]) {
        if (!file.id) continue;
        if (existingNames.has(file.name)) {
          skipped += 1;
          continue;
        }
        const path = `${pathPrefix}/${file.name}`;
        const { data: blob, error: downloadError } = await client.storage
          .from(PRIVATE_BUCKET)
          .download(path);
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
    if (!allowedBuckets.includes(String(bucket)) || typeof path !== "string" || path.length > 500) {
      throw new Error("Invalid Fantasy Arena document path.");
    }

    let decodedPath = path;
    try {
      // Decode repeatedly to reject double-encoded traversal attempts as well.
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const next = decodeURIComponent(decodedPath);
        if (next === decodedPath) break;
        decodedPath = next;
      }
    } catch {
      throw new Error("Invalid Fantasy Arena document path.");
    }

    const segments = decodedPath.split("/");
    const validCategory = FANTASY_ARENA_DOCUMENT_CATEGORIES.some(
      ({ id }) =>
        segments.length === 3 &&
        segments[0] === PREFIX &&
        segments[1] === id &&
        Boolean(segments[2]) &&
        segments[2] !== "." &&
        segments[2] !== "..",
    );
    if (
      !validCategory ||
      decodedPath.includes("\\") ||
      decodedPath.includes("\0") ||
      segments.some((segment) => segment === "." || segment === "..")
    ) {
      throw new Error("Invalid Fantasy Arena document path.");
    }
    return { bucket: String(bucket), path: decodedPath };
  })
  .handler(async ({ data, context }): Promise<DeleteResult> => {
    const client = await adminClient(context as Ctx);
    if (!client) return { ok: false, message: "Admin only." };
    const { error } = await client.storage.from(data.bucket).remove([data.path]);
    return error ? { ok: false, message: "Delete failed." } : { ok: true };
  });
