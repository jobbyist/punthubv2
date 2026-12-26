import { supabase } from "@/integrations/supabase/client";

/** One stored file as the admin document pages list it. The list holds no link: see openStoredFile. */
export type StoredFile = {
  bucket: string;
  path: string;
  folder: string;
  file: string;
  created_at: string | null;
  size: number | null;
};
export type StoredFilePage = {
  total: number;
  /** Matching files per folder, across every page. */
  folders: Record<string, number>;
  files: StoredFile[];
};

export const FILES_PER_PAGE = 50;
const LINK_SECONDS = 300;
const PUBLIC_BUCKET = "puntr-fantasy-arena-public";

/** One database query for one page of names. It never asks storage for anything. */
export async function listStoredFiles(
  library: "internal" | "arena",
  folders: readonly string[],
  { query = "", page = 0, perPage = FILES_PER_PAGE } = {},
): Promise<StoredFilePage> {
  const { data, error } = await supabase.rpc(
    "admin_stored_files" as never,
    {
      p_library: library,
      p_folders: folders,
      p_query: query,
      p_limit: perPage,
      p_offset: page * perPage,
    } as never,
  );
  if (error) throw new Error((error as { message: string }).message);
  return data as unknown as StoredFilePage;
}

/**
 * Starts the download of this one file. A private file gets a five-minute link, made now; a public one needs no
 * request at all. False when storage refuses.
 */
export async function openStoredFile(file: Pick<StoredFile, "bucket" | "path" | "file">) {
  const bucket = supabase.storage.from(file.bucket);
  const options = { download: file.file };
  if (file.bucket === PUBLIC_BUCKET) {
    window.location.assign(bucket.getPublicUrl(file.path, options).data.publicUrl);
    return true;
  }
  const { data, error } = await bucket.createSignedUrl(file.path, LINK_SECONDS, options);
  if (error || !data) return false;
  window.location.assign(data.signedUrl);
  return true;
}

/** "51 to 100 of 331", and whether there is a page either side. */
export function pageRange(total: number, page: number, perPage = FILES_PER_PAGE) {
  const from = Math.min(page * perPage + 1, total);
  const to = Math.min((page + 1) * perPage, total);
  return { label: `${from} to ${to} of ${total}`, previous: page > 0, next: to < total };
}
