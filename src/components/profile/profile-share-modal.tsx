import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Copy, Download, Share2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  ProfileSnapshotCard,
  snapshotSvgToPng,
  type ProfileSnapshotData,
} from "@/components/profile/profile-snapshot-card";

async function avatarAsDataUrl(url: string | null): Promise<string | null> {
  if (!url || !/^https?:\/\//i.test(url)) return null;
  try {
    const response = await fetch(url, { mode: "cors", credentials: "omit" });
    if (!response.ok) return null;
    const blob = await response.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export function ProfileShareModal({
  open,
  onOpenChange,
  data,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  data: Omit<ProfileSnapshotData, "avatarDataUrl"> & { avatarUrl: string | null };
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [avatarDataUrl, setAvatarDataUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState<"download" | "share" | null>(null);
  const [copied, setCopied] = useState(false);
  const snapshotData = useMemo(() => ({ ...data, avatarDataUrl }), [data, avatarDataUrl]);
  const profileUrl = `https://puntr.co.za/u/${data.username}`;

  useEffect(() => {
    if (!open) return;
    let active = true;
    void avatarAsDataUrl(data.avatarUrl).then((value) => {
      if (active) setAvatarDataUrl(value);
    });
    return () => {
      active = false;
    };
  }, [open, data.avatarUrl]);

  async function createFile() {
    if (!svgRef.current) throw new Error("Snapshot is not ready");
    const blob = await snapshotSvgToPng(svgRef.current);
    return new File([blob], `puntr-record-${data.username}.png`, { type: "image/png" });
  }

  async function download() {
    setBusy("download");
    try {
      const file = await createFile();
      const url = URL.createObjectURL(file);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = file.name;
      anchor.click();
      URL.revokeObjectURL(url);
      toast.success("Your Puntr record image is ready.");
    } catch {
      toast.error("Could not export the record image. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  async function share() {
    setBusy("share");
    try {
      const file = await createFile();
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          title: `${data.username} | Puntr Record`,
          text: "My verified Puntr record.",
          files: [file],
        });
      } else {
        const url = URL.createObjectURL(file);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = file.name;
        anchor.click();
        URL.revokeObjectURL(url);
        toast.info("Image sharing is not supported here, so the PNG was downloaded.");
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        toast.error("Could not share the record image. Try downloading it instead.");
      }
    } finally {
      setBusy(null);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(profileUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Could not copy the profile link.");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] max-w-[min(94vw,560px)] overflow-y-auto rounded-2xl border-border bg-background p-4 sm:p-6">
        <DialogHeader className="pr-8">
          <DialogTitle>Share your Puntr record</DialogTitle>
          <DialogDescription>
            Download your verified record card or share the image directly.
          </DialogDescription>
        </DialogHeader>
        <div className="mx-auto w-full max-w-[420px] overflow-hidden rounded-xl border border-border bg-card shadow-2xl">
          <ProfileSnapshotCard svgRef={svgRef} data={snapshotData} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button onClick={() => void download()} disabled={busy !== null} className="rounded-xl">
            <Download className="size-4" /> {busy === "download" ? "Preparing…" : "Download Image"}
          </Button>
          <Button
            onClick={() => void share()}
            disabled={busy !== null}
            variant="outline"
            className="rounded-xl"
          >
            <Share2 className="size-4" /> {busy === "share" ? "Preparing…" : "Share Image"}
          </Button>
        </div>
        <Button
          onClick={() => void copyLink()}
          variant="ghost"
          size="sm"
          className="w-full rounded-xl text-muted-foreground"
        >
          {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
          {copied ? "Link copied" : "Copy profile link"}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
