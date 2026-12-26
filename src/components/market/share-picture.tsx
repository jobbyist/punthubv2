import { ImageDown } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { featureHeroSecondary } from "@/components/feature/feature-hero";
import { trackEvent } from "@/lib/analytics";
import { renderPicture, type PictureShape, type PictureSpec } from "@/lib/market/share";
import { sendPicture } from "@/lib/share-card";

/** Share a result as a picture: square for WhatsApp and posts, tall for stories. Made on this device. */
export function SharePicture({
  label,
  text,
  fileName,
  feature,
  build,
}: {
  label: string;
  text: string;
  fileName: string;
  feature: string;
  build: () => PictureSpec;
}) {
  const { t } = useTranslation("market");
  const { t: tl } = useTranslation("leagues");
  const [busy, setBusy] = useState(false);
  // REVIEW ONLY
  if (typeof window !== "undefined") (window as unknown as Record<string, unknown>)["__pic"] = (shape: PictureShape) => renderPicture(build(), shape);

  async function run(shape: PictureShape) {
    if (busy) return;
    setBusy(true);
    try {
      const blob = await renderPicture(build(), shape);
      const method = await sendPicture(blob, `${fileName}-${shape}.png`, text);
      if (method === "download") toast.success(tl("page.cardSaved"));
      if (method) trackEvent("market_picture_shared", { feature, what: shape, method });
    } catch (e) {
      console.error("share picture failed", e);
      toast.error(tl("errors.generic"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={featureHeroSecondary} disabled={busy}>
        <ImageDown className="size-5" aria-hidden /> {busy ? t("shareCard.making") : label}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        {(["square", "story"] as const).map((shape) => (
          <DropdownMenuItem
            key={shape}
            className="min-h-11 text-[15px]"
            onSelect={() => void run(shape)}
          >
            {t(`shareCard.${shape}`)}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
