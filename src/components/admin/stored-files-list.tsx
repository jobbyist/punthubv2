import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useAsync } from "@/hooks/use-async";
import { listStoredFiles, openStoredFile, pageRange, type StoredFile } from "@/lib/stored-files";

type Folder = { id: string; label: string; note?: string };

/**
 * A page of stored files, grouped by folder. Names come from one database query; a link is made only when an admin
 * downloads a file, so opening the page costs the same however many files there are.
 */
export function StoredFilesList({
  library,
  folders,
  query,
  tick,
  empty,
  detail,
  actions,
}: {
  library: "internal" | "arena";
  folders: readonly Folder[];
  query: string;
  /** Change it to read the list again. */
  tick: number;
  empty: ReactNode;
  detail?: (file: StoredFile) => string;
  actions: (file: StoredFile) => ReactNode;
}) {
  const shown = folders.map((f) => f.id).join(",");
  // Wait for a pause in typing, so a search is one query and not one per letter.
  const [search, setSearch] = useState(query.trim());
  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(query.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [query]);

  const [at, setAt] = useState({ key: "", page: 0 });
  const key = `${shown}|${search}`;
  const page = at.key === key ? at.page : 0;
  const [again, setAgain] = useState(0);
  const { data, loading, failed } = useAsync(
    () => listStoredFiles(library, shown.split(","), { query: search, page }),
    [library, key, page, tick, again],
  );
  const [opening, setOpening] = useState<string | null>(null);

  async function download(file: StoredFile) {
    setOpening(file.path);
    const ok = await openStoredFile(file).catch(() => false);
    setOpening(null);
    if (!ok) toast.error("Could not open the file. Please try again in a minute.");
  }

  if (loading && !data) return <p className="mt-3 text-sm">Loading…</p>;
  if (failed || !data)
    return (
      <div role="alert" className="mt-3 text-sm">
        <p className="text-destructive">Could not load the files. Wait a minute, then try again.</p>
        <Button size="sm" variant="outline" className="mt-2" onClick={() => setAgain((n) => n + 1)}>
          Try again
        </Button>
      </div>
    );
  // The last file of the last page was deleted: step back.
  if (!data.files.length && page > 0)
    return (
      <Button size="sm" variant="outline" className="mt-3" onClick={() => setAt({ key, page: 0 })}>
        Back to the first page
      </Button>
    );
  if (!data.files.length) return <>{empty}</>;

  const range = pageRange(data.total, page);
  return (
    <div aria-busy={loading}>
      {folders.map((folder) => {
        const files = data.files.filter((f) => f.folder === folder.id);
        if (!files.length) return null;
        return (
          <div key={folder.id} className="mt-5">
            <h4 className="font-semibold">
              {folder.label} ({data.folders[folder.id] ?? files.length})
            </h4>
            {folder.note && <p className="text-xs text-muted-foreground">{folder.note}</p>}
            <ul className="divide-y divide-border">
              {files.map((file) => (
                <li
                  key={`${file.bucket}/${file.path}`}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <p className="break-all text-sm font-medium">{file.file}</p>
                    <p className="text-xs text-muted-foreground">
                      {[
                        detail?.(file),
                        file.created_at &&
                          new Date(file.created_at).toLocaleString("en-ZA", {
                            timeZone: "Africa/Johannesburg",
                          }),
                        file.size && `${Math.max(1, Math.round(file.size / 1024))} KB`,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={opening === file.path}
                      onClick={() => void download(file)}
                    >
                      {opening === file.path ? "Opening…" : "Download"}
                    </Button>
                    {actions(file)}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
      {(range.previous || range.next) && (
        <nav
          aria-label="Pages of files"
          className="mt-5 flex flex-wrap items-center justify-between gap-3"
        >
          <p className="text-sm text-muted-foreground">{range.label}</p>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={!range.previous || loading}
              onClick={() => setAt({ key, page: page - 1 })}
            >
              Previous
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={!range.next || loading}
              onClick={() => setAt({ key, page: page + 1 })}
            >
              Next
            </Button>
          </div>
        </nav>
      )}
    </div>
  );
}
