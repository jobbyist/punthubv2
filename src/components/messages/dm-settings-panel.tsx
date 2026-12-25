import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { DmSwitches } from "@/components/messages/dm-switches";
import { Button } from "@/components/ui/button";
import {
  fetchBlocks,
  fetchDmPlatformStatus,
  unblockMember,
  type DmBlock,
  type DmPlatformStatus,
} from "@/lib/direct-messages";

/** Account > Privacy: who may message me (both off by default) and the members I have blocked. */
export function DmSettingsPanel({ userId }: { userId: string }) {
  const { t } = useTranslation("messages");
  const [platform, setPlatform] = useState<DmPlatformStatus | null>(null);
  const [blocks, setBlocks] = useState<DmBlock[]>([]);

  const loadBlocks = useCallback(() => {
    fetchBlocks()
      .then(setBlocks)
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    void fetchDmPlatformStatus().then(setPlatform);
    loadBlocks();
  }, [loadBlocks]);

  // The profile and Messages buttons link straight here; the panel arrives after the page, so bring it into view.
  const ready = platform !== null;
  useEffect(() => {
    if (ready && window.location.hash === "#messages")
      document.getElementById("messages")?.scrollIntoView({ block: "start" });
  }, [ready]);

  async function unblock(b: DmBlock) {
    try {
      await unblockMember(b.user_id);
      toast.success(t("settings.unblocked", { username: b.username }));
      loadBlocks();
    } catch {
      toast.error(t("settings.error"));
    }
  }

  if (!platform) return null;
  return (
    <section id="messages" className="card-surface mt-6 scroll-mt-24 p-5">
      <h2 className="text-lg">{t("settings.title")}</h2>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
        {platform.enabled ? t("settings.body") : t("settings.off")}
      </p>
      {platform.enabled && (
        <div className="mt-3">
          <DmSwitches userId={userId} />
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {t("settings.privacy", { days: platform.retentionDays })}
          </p>
        </div>
      )}
      {(platform.enabled || blocks.length > 0) && (
        <>
          <h3 className="mt-6 text-base">{t("settings.blockedTitle")}</h3>
          {blocks.length === 0 ? (
            <p className="mt-1 text-sm text-muted-foreground">{t("settings.blockedEmpty")}</p>
          ) : (
            <ul className="mt-1 divide-y divide-border">
              {blocks.map((b) => (
                <li
                  key={b.user_id}
                  className="flex min-h-16 items-center justify-between gap-3 py-2"
                >
                  <span className="truncate text-base font-semibold">{b.username}</span>
                  <Button
                    variant="outline"
                    className="min-h-11 rounded-full"
                    onClick={() => void unblock(b)}
                  >
                    {t("settings.unblock")}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
