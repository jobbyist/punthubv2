import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const BUCKET = "arena-story";
/** Lower-case folders and names only, with a file type the storage accepts. */
const file = z
  .string()
  .regex(/^[a-z0-9-]+(\/[a-z0-9-]+)*\.(webp|png|mp3|m4a|mp4)$/)
  .max(120);

/** Refuses anyone who isn't an admin with a two-factor sign-in, and returns the files that must stay. */
async function studio(context: { supabase: unknown }) {
  const { data, error } = await (context.supabase as SupabaseClient).rpc(
    "fantasy_admin_story_files_in_use",
  );
  if (error) throw new Error("not_admin");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return { inUse: data as string[], files: supabaseAdmin.storage.from(BUCKET) };
}

/** Links to any of the private files, for looking at an episode before members can. */
export const studioLinks = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => z.object({ paths: z.array(z.string()).max(400) }).parse(input))
  .handler(async ({ data, context }): Promise<Record<string, string>> => {
    const { files } = await studio(context);
    if (!data.paths.length) return {};
    const { data: signed, error } = await files.createSignedUrls(data.paths, 2 * 60 * 60);
    if (error) throw new Error("links_failed");
    return Object.fromEntries(
      signed.flatMap((s) => (s.path && s.signedUrl ? [[s.path, s.signedUrl]] : [])),
    );
  });

/** A one-time place to send one new file. An existing file is never written over. */
export const studioUpload = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => z.object({ path: file }).parse(input))
  .handler(async ({ data, context }): Promise<{ path: string; token: string }> => {
    const { files } = await studio(context);
    const { data: made, error } = await files.createSignedUploadUrl(data.path);
    if (error) throw new Error("upload_failed");
    return { path: made.path, token: made.token };
  });

export interface StudioFile {
  path: string;
  size: number;
  at: string | null;
  used: boolean;
}

/** Every private file, two folders deep, and whether something uses it. */
export const studioFiles = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<StudioFile[]> => {
    const { files, inUse } = await studio(context);
    const used = new Set(inUse);
    const read = async (folder: string, depth: number): Promise<StudioFile[]> => {
      const { data, error } = await files.list(folder, { limit: 1000 });
      if (error) throw new Error("list_failed");
      const parts = await Promise.all(
        data.map(async (f) => {
          const path = folder ? `${folder}/${f.name}` : f.name;
          if (!f.id) return depth > 0 ? read(path, depth - 1) : [];
          const size = Number((f.metadata as { size?: number } | null)?.size ?? 0);
          return [{ path, size, at: f.created_at ?? null, used: used.has(path) }];
        }),
      );
      return parts.flat();
    };
    return read("", 2);
  });

/** Removes a file nothing uses. */
export const studioRemove = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => z.object({ path: z.string().min(1).max(200) }).parse(input))
  .handler(async ({ data, context }): Promise<void> => {
    const { files, inUse } = await studio(context);
    if (inUse.includes(data.path)) throw new Error("file_in_use");
    const { error } = await files.remove([data.path]);
    if (error) throw new Error("remove_failed");
  });
