import { useState } from "react";
import { toast } from "sonner";

import { StoredFilesList } from "@/components/admin/stored-files-list";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import {
  FANTASY_ARENA_DOCUMENT_CATEGORIES,
  documentMime,
  safeDocumentName,
} from "@/lib/internal-documents";
import {
  adminDeleteFantasyArenaDocument,
  adminPublishExistingFantasyArenaDocuments,
} from "@/lib/fantasy-arena-admin.functions";

const BUCKET = "puntr-fantasy-arena-public";
const PREFIX = "fantasy-arena";
const MAX_BYTES = 20 * 1024 * 1024;
const panel = "card-surface p-5";

export function FantasyArenaAdminTab() {
  const [tick, setTick] = useState(0);
  const [category, setCategory] = useState<string>("feature-guide");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);

  async function upload(files: File[]) {
    if (!files.length) return;
    setBusy(true);
    let uploaded = 0;
    try {
      for (const file of files) {
        const mime = documentMime(file.name);
        if (!mime) {
          toast.error(`${file.name}: unsupported file type.`);
          continue;
        }
        if (file.size > MAX_BYTES) {
          toast.error(`${file.name}: exceeds the 20 MB limit.`);
          continue;
        }

        const name = safeDocumentName(file.name);
        const body = new File([file], name, { type: mime });
        const storage = supabase.storage.from(BUCKET);
        const path = `${PREFIX}/${category}/${name}`;
        let { error } = await storage.upload(path, body, { upsert: false });
        if (error && /exists|duplicate/i.test(error.message)) {
          ({ error } = await storage.upload(`${PREFIX}/${category}/${Date.now()}_${name}`, body, {
            upsert: false,
          }));
        }
        if (error) toast.error(`${file.name}: ${error.message}`);
        else uploaded += 1;
      }
      if (uploaded) {
        toast.success(
          uploaded === 1 ? "Fantasy Arena file published." : `${uploaded} files published.`,
        );
        setTick((value) => value + 1);
      }
    } catch {
      toast.error("The upload could not be completed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function publishExisting() {
    setBusy(true);
    try {
      const result = await adminPublishExistingFantasyArenaDocuments();
      if (!result.ok && !("published" in result)) {
        toast.error(result.message);
        return;
      }
      const details = result as { published: number; skipped: number; failed: number };
      if (details.failed) {
        toast.error(
          `Published ${details.published}; ${details.failed} failed. Retry after checking the affected files.`,
        );
      } else {
        toast.success(
          `Published ${details.published} existing files; ${details.skipped} already existed.`,
        );
      }
      setTick((value) => value + 1);
    } catch {
      toast.error("Could not publish the existing Fantasy Arena documents.");
    } finally {
      setBusy(false);
    }
  }

  async function copyLink(path: string) {
    try {
      const url = supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
      await navigator.clipboard.writeText(url);
      toast.success("Public download link copied.");
    } catch {
      toast.error("Could not copy the link. Open the download link and copy it from your browser.");
    }
  }

  async function remove(bucket: string, path: string) {
    if (busy || !window.confirm("Permanently delete this Fantasy Arena file?")) return;
    setBusy(true);
    try {
      const result = await adminDeleteFantasyArenaDocument({ data: { bucket, path } });
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      toast.success("File deleted.");
      setTick((value) => value + 1);
    } catch {
      toast.error("Could not delete the file. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const selectClass = "block h-10 rounded-lg border border-input bg-background px-3 text-sm";

  return (
    <div className="space-y-5">
      <section className={panel}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
              Fantasy Arena 3.0
            </p>
            <h3 className="mt-1 text-xl font-bold">Project document library</h3>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              Upload the feature guide, product requirements, technical documents, brand assets, UI
              mock-ups and launch creatives.
            </p>
          </div>
          <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-3 py-1 text-xs text-amber-700 dark:text-amber-300">
            Public files · Admin uploads only
          </span>
        </div>

        <div
          role="alert"
          className="mt-4 rounded-lg border border-amber-500/40 bg-amber-500/5 p-3 text-sm"
        >
          <strong>Public access:</strong> anyone who has a file URL can download documents in this
          library. Upload only material approved for public distribution. Do not upload confidential
          commercial information, private partner documents, credentials or personal data. Keep
          those in Admin → Internal Documents.
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-[minmax(0,220px)_1fr] sm:items-end">
          <label className="block text-sm font-medium">
            File category
            <select
              className={`${selectClass} mt-1 w-full`}
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              disabled={busy}
            >
              {FANTASY_ARENA_DOCUMENT_CATEGORIES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium">
            Upload files
            <input
              type="file"
              multiple
              data-testid="fantasy-arena-document-upload"
              aria-label="Choose Fantasy Arena project files"
              disabled={busy}
              className="mt-1 block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-primary file:px-3 file:py-2 file:font-semibold file:text-primary-foreground"
              onChange={(event) => {
                const files = Array.from(event.target.files ?? []);
                event.target.value = "";
                void upload(files);
              }}
            />
          </label>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          PDF, Office documents, PNG/JPG/WebP images, text, Markdown, CSV, JSON and ZIP files.
          Maximum 20 MB per file. Duplicate filenames are retained as separate uploads.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => void publishExisting()}
          >
            Publish existing Fantasy Arena files
          </Button>
          <span className="text-xs text-muted-foreground">
            Copies existing private library files into the public bucket; the originals remain
            private.
          </span>
        </div>
        {busy && (
          <p role="status" className="mt-3 text-sm text-primary">
            Processing files…
          </p>
        )}
      </section>

      <section className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold">Uploaded project files</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Public links do not expire. Private legacy files retain five-minute signed links until
              published.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Input
              className="w-48"
              placeholder="Search filenames"
              aria-label="Search Fantasy Arena filenames"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            <Button size="sm" variant="outline" onClick={() => setTick((value) => value + 1)}>
              Refresh
            </Button>
          </div>
        </div>

        <StoredFilesList
          library="arena"
          folders={FANTASY_ARENA_DOCUMENT_CATEGORIES}
          query={query}
          tick={tick}
          detail={(file) => (file.bucket === BUCKET ? "Public" : "Private, not yet published")}
          empty={
            <div className="mt-5 rounded-xl border border-dashed border-border px-4 py-8 text-center">
              <p className="font-medium">No Fantasy Arena files found.</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Clear the search, or start with the feature guide and approved design references.
              </p>
            </div>
          }
          actions={(file) => (
            <>
              {file.bucket === BUCKET && (
                <Button size="sm" variant="outline" onClick={() => void copyLink(file.path)}>
                  Copy link
                </Button>
              )}
              <Button
                size="sm"
                variant="destructive"
                onClick={() => void remove(file.bucket, file.path)}
              >
                Delete
              </Button>
            </>
          )}
        />
      </section>
    </div>
  );
}
