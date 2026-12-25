import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import type { MediaKind } from "@/lib/arena-story/studio";
import { studioLinks, studioUpload } from "@/lib/arena-story/studio.functions";

const TYPES: Record<string, string> = {
  webp: "image/webp",
  png: "image/png",
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  mp4: "video/mp4",
};
const ALLOWED: Record<MediaKind, string[]> = {
  picture: ["webp", "png"],
  voice: ["mp3", "m4a"],
  clip: ["mp4"],
};
const MAX = 20 * 1024 * 1024;

/** Links to the private files at these paths, and a way to send a new one into `folder`. */
export function useStoryFiles(paths: string[], folder: string) {
  const [links, setLinks] = useState<Record<string, string>>({});
  const asked = useRef(new Set<string>());
  const wanted = paths.filter(Boolean).join("\n");
  useEffect(() => {
    const fresh = wanted.split("\n").filter((p) => p && !asked.current.has(p));
    if (!fresh.length) return;
    fresh.forEach((p) => asked.current.add(p));
    studioLinks({ data: { paths: fresh } })
      .then((made) => setLinks((old) => ({ ...old, ...made })))
      .catch(() => {
        fresh.forEach((p) => asked.current.delete(p));
        toast.error("Could not open the pictures and sound. Refresh to try again.");
      });
  }, [wanted]);

  /** The new file's place, or null when it did not work. The admin has been told why. */
  async function send(file: File, kind: MediaKind): Promise<string | null> {
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (!ALLOWED[kind].includes(ext)) {
      toast.error(`Use a ${ALLOWED[kind].join(" or ")} file here.`);
      return null;
    }
    if (file.size > MAX) {
      toast.error("That file is over 20 MB. Make it smaller first.");
      return null;
    }
    const base =
      file.name
        .replace(/\.[^.]*$/, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 40) || kind;
    try {
      const { path, token } = await studioUpload({
        data: { path: `${folder}/${base}-${Date.now().toString(36)}.${ext}` },
      });
      const { error } = await supabase.storage
        .from("arena-story")
        .uploadToSignedUrl(path, token, file, { contentType: TYPES[ext]! });
      if (error) throw error;
      toast.success("The file is in. Save to keep it.");
      return path;
    } catch (e) {
      console.error("story file upload failed", e);
      toast.error("The file did not go through. Please try again.");
      return null;
    }
  }
  return { links, send };
}
