import { useEffect, useState, type ChangeEvent } from "react";
import { ImagePlus, Search, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import type { SupabaseClient } from "@supabase/supabase-js";

const db = supabase as unknown as SupabaseClient;

export type PendingCommunityMedia =
  | { kind: "image"; file: File; preview: string; alt: string }
  | { kind: "gif"; url: string; preview: string; alt: string };

type Gif = {
  id: string;
  title: string;
  preview: string;
  url: string;
  width: number;
  height: number;
};
const gifSearchCache = new Map<string, { data: Gif[]; expiresAt: number }>();
type StoredMedia = {
  id: string;
  media_type: "image" | "gif";
  storage_path: string | null;
  external_url: string | null;
  alt_text: string | null;
};

export function CommunityMediaComposer({
  value,
  onChange,
}: {
  value: PendingCommunityMedia[];
  onChange: (items: PendingCommunityMedia[]) => void;
}) {
  const [gifOpen, setGifOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [gifs, setGifs] = useState<Gif[]>([]);
  const [gifLoading, setGifLoading] = useState(false);
  const [gifError, setGifError] = useState(false);
  const [gifErrorMessage, setGifErrorMessage] = useState("");

  async function searchGifs(term = query) {
    const normalized = term.trim().replace(/\s+/g, " ").slice(0, 80);
    const cacheKey = normalized.toLowerCase();
    const cached = gifSearchCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      setGifs(cached.data);
      setGifError(false);
      setGifErrorMessage("");
      return;
    }

    setGifLoading(true);
    setGifError(false);
    setGifErrorMessage("");
    try {
      const response = await fetch(
        `/api/giphy${normalized ? `?q=${encodeURIComponent(normalized)}` : ""}`,
      );
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        const retryAfter = response.headers.get("Retry-After");
        const message =
          response.status === 429
            ? `Puntr has reached its shared GIF search allowance. Try again in about ${Math.max(1, Math.ceil(Number(retryAfter ?? 60) / 60))} minute(s).`
            : (payload.error ?? "GIF search is temporarily unavailable. Please try again shortly.");
        throw new Error(message);
      }
      const data = Array.isArray(payload.data) ? (payload.data as Gif[]) : [];
      gifSearchCache.set(cacheKey, { data, expiresAt: Date.now() + 60_000 });
      if (gifSearchCache.size > 40) {
        const oldestKey = gifSearchCache.keys().next().value;
        if (oldestKey) gifSearchCache.delete(oldestKey);
      }
      setGifs(data);
    } catch (error) {
      setGifError(true);
      setGifErrorMessage(
        error instanceof Error ? error.message : "GIF search is temporarily unavailable.",
      );
      setGifs([]);
    } finally {
      setGifLoading(false);
    }
  }

  useEffect(() => {
    if (gifOpen && gifs.length === 0) void searchGifs("");
    // Fetch trending GIFs once when the picker opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gifOpen]);

  function addImages(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    const accepted = files.filter(
      (file) =>
        ["image/jpeg", "image/png", "image/webp"].includes(file.type) &&
        file.size <= 5 * 1024 * 1024,
    );
    if (accepted.length !== files.length)
      toast.error("Use JPG, PNG or WebP images up to 5 MB each.");
    const remaining = Math.max(0, 4 - value.length);
    const additions = accepted.slice(0, remaining).map((file) => ({
      kind: "image" as const,
      file,
      preview: URL.createObjectURL(file),
      alt: file.name,
    }));
    if (accepted.length > remaining)
      toast.error("A post can contain up to four media attachments.");
    onChange([...value, ...additions]);
    event.target.value = "";
  }

  function remove(index: number) {
    const item = value[index];
    if (item?.kind === "image") URL.revokeObjectURL(item.preview);
    onChange(value.filter((_, i) => i !== index));
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-semibold text-muted-foreground transition hover:border-primary/50 hover:text-primary">
          <ImagePlus className="size-4" /> Add image
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="sr-only"
            onChange={addImages}
          />
        </label>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => setGifOpen((open) => !open)}
        >
          GIF
        </Button>
      </div>
      {value.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {value.map((item, index) => (
            <div
              key={item.preview}
              className="relative h-20 w-24 overflow-hidden rounded-lg border border-border bg-muted"
            >
              <img src={item.preview} alt={item.alt} className="h-full w-full object-cover" />
              <button
                type="button"
                onClick={() => remove(index)}
                aria-label="Remove attachment"
                className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-black/70 text-white"
              >
                <X className="size-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
      {gifOpen && (
        <div className="rounded-xl border border-border bg-muted/20 p-3">
          <form
            className="mb-3 flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              void searchGifs();
            }}
          >
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search GIPHY"
                className="h-9 w-full rounded-lg border border-input bg-background pl-9 pr-3 text-sm"
              />
            </div>
            <Button type="submit" size="sm" disabled={gifLoading}>
              Search
            </Button>
          </form>
          {gifError ? (
            <p className="text-xs text-muted-foreground">
              {gifErrorMessage || "GIF search is temporarily unavailable."}
            </p>
          ) : gifLoading ? (
            <p className="py-4 text-center text-xs text-muted-foreground">Loading GIFs…</p>
          ) : gifs.length === 0 ? (
            <p className="py-4 text-center text-xs text-muted-foreground">No GIFs found.</p>
          ) : (
            <div className="grid max-h-64 grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-4">
              {gifs.map((gif) => (
                <button
                  key={gif.id}
                  type="button"
                  onClick={() => {
                    if (value.length >= 4) {
                      toast.error("A post can contain up to four media attachments.");
                      return;
                    }
                    onChange([
                      ...value,
                      { kind: "gif", url: gif.url, preview: gif.preview, alt: gif.title },
                    ]);
                    setGifOpen(false);
                  }}
                  className="overflow-hidden rounded-lg border border-border bg-background transition hover:border-primary"
                >
                  <img
                    src={gif.preview}
                    alt={gif.title}
                    loading="lazy"
                    className="h-20 w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
          <p className="mt-2 text-right text-[10px] font-semibold tracking-wide text-muted-foreground">
            Powered by GIPHY
          </p>
        </div>
      )}
    </div>
  );
}

export async function saveCommunityMedia(
  postId: string,
  authorId: string,
  media: PendingCommunityMedia[],
) {
  if (!media.length) return;
  const records: {
    post_id: string;
    author_id: string;
    media_type: "image" | "gif";
    storage_path: string | null;
    external_url: string | null;
    alt_text: string;
  }[] = [];
  const uploadedPaths: string[] = [];
  try {
    for (const item of media) {
      if (item.kind === "gif") {
        records.push({
          post_id: postId,
          author_id: authorId,
          media_type: "gif",
          storage_path: null,
          external_url: item.url,
          alt_text: item.alt,
        });
        continue;
      }
      const extension =
        item.file.type === "image/png" ? "png" : item.file.type === "image/webp" ? "webp" : "jpg";
      const path = `${authorId}/${postId}/${crypto.randomUUID()}.${extension}`;
      const { error } = await supabase.storage.from("community-media").upload(path, item.file, {
        contentType: item.file.type,
        cacheControl: "31536000",
        upsert: false,
      });
      if (error) throw error;
      uploadedPaths.push(path);
      records.push({
        post_id: postId,
        author_id: authorId,
        media_type: "image",
        storage_path: path,
        external_url: null,
        alt_text: item.alt,
      });
    }
    const { error } = await db.from("community_post_media").insert(records);
    if (error) throw error;
  } catch (error) {
    if (uploadedPaths.length) {
      const { error: cleanupError } = await supabase.storage
        .from("community-media")
        .remove(uploadedPaths);
      if (cleanupError) console.error("community media rollback cleanup failed", cleanupError);
    }
    throw error;
  }
}

export function CommunityMediaGallery({ media }: { media: StoredMedia[] }) {
  if (!media.length) return null;
  return (
    <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
      {media.map((item) => {
        const src =
          item.media_type === "gif"
            ? item.external_url
            : item.storage_path
              ? supabase.storage.from("community-media").getPublicUrl(item.storage_path).data
                  .publicUrl
              : null;
        return src ? (
          <a
            key={item.id}
            href={src}
            target="_blank"
            rel="noreferrer"
            className="overflow-hidden rounded-xl border border-border bg-muted"
          >
            <img
              src={src}
              alt={item.alt_text ?? "Community attachment"}
              loading="lazy"
              className="max-h-64 w-full object-cover"
            />
          </a>
        ) : null;
      })}
    </div>
  );
}
