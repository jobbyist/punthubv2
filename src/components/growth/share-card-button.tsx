import { ImageDown } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { renderShareCard, type ShareCardSpec } from "@/lib/share-card";

/**
 * Builds a branded share card on this device and hands it to the phone's share sheet (WhatsApp is in it).
 * Where the browser cannot share files (most desktops), the card is saved instead, with a prompt to attach it.
 * Nothing is uploaded: the image is drawn locally and the only thing that leaves is what the member chooses to send.
 */
export function ShareCardButton({
  build,
  label,
  text,
  fileName,
  onShared,
  children,
  variant = "outline",
}: {
  build: () => ShareCardSpec;
  /** Small label in the card's top-right corner, e.g. "Mini-League". */
  label: string;
  /** Message sent with the image: league name and link only, no usernames. */
  text: string;
  fileName: string;
  onShared: (method: "native" | "download") => void;
  children: ReactNode;
  variant?: "default" | "outline";
}) {
  const { t } = useTranslation("leagues");
  const [busy, setBusy] = useState(false);

  async function run() {
    if (busy) return;
    setBusy(true);
    try {
      const blob = await renderShareCard(build(), label);
      const file = new File([blob], fileName, { type: "image/png" });
      if (typeof navigator !== "undefined" && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], text });
          onShared("native");
        } catch (e) {
          // Closing the share sheet is not an error.
          if (!(e instanceof DOMException && e.name === "AbortError")) throw e;
        }
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
      toast.success(t("page.cardSaved"));
      onShared("download");
    } catch (e) {
      console.error("share card failed", e);
      toast.error(t("errors.generic"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button variant={variant} disabled={busy} onClick={() => void run()}>
      <ImageDown className="size-4" aria-hidden /> {busy ? t("page.cardBusy") : children}
    </Button>
  );
}
