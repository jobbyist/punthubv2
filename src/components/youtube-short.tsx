import { ArrowUpRight } from "lucide-react";
import { useTranslation } from "react-i18next";

/**
 * The captioned Puntr explainer, published as a YouTube Short. It is only rendered after a visitor presses "Watch
 * the video", so nothing from YouTube loads on page view. We use the privacy-enhanced domain
 * (youtube-nocookie.com); YouTube may still store data once the player runs. See /privacy and /cookies.
 */
export const EXPLAINER_SHORT_ID = "4hfiwWrwprw";
export const EXPLAINER_SHORT_WATCH_URL = `https://www.youtube.com/shorts/${EXPLAINER_SHORT_ID}`;
const EMBED_URL = `https://www.youtube-nocookie.com/embed/${EXPLAINER_SHORT_ID}?autoplay=1&playsinline=1&rel=0&modestbranding=1&cc_load_policy=1`;

export function YouTubeShort({ className = "" }: { className?: string }) {
  const { t } = useTranslation("home");
  return (
    <div className="mx-auto w-full max-w-[min(24rem,calc(80vh*9/16))]">
      <div className={`relative aspect-[9/16] w-full bg-black ${className}`}>
        <iframe
          className="absolute inset-0 size-full border-0"
          src={EMBED_URL}
          title={t("video.iframeTitle")}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>
      <a
        href={EXPLAINER_SHORT_WATCH_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-3 flex items-center justify-center gap-1 text-xs text-white/80 transition-colors hover:text-primary"
      >
        {t("video.watchOnYoutube")} <ArrowUpRight className="size-3" aria-hidden />
      </a>
    </div>
  );
}
