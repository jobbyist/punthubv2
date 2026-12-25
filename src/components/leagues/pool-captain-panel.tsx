import { Download, Link2, Share2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { BringPoolButton } from "@/components/leagues/bring-pool";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { showsMemberCount } from "@/lib/leagues-data";
import { trackEvent } from "@/lib/analytics";
import {
  fetchCaptainProgress,
  joinedPercent,
  poolInviteUrl,
  shouldNudge,
  type CaptainProgress,
} from "@/lib/pool-move";
import { whatsappUrl } from "@/lib/referral";

/**
 * Captain tools for a moved pool: how many of the expected members joined, a fresh WhatsApp share, a line for the
 * group description and a reminder after 48 hours. Every message goes from the captain's own phone.
 */
export function PoolCaptainPanel({
  leagueId,
  leagueName,
  inviteCode,
  maxMembers,
}: {
  leagueId: string;
  leagueName: string;
  inviteCode: string;
  maxMembers: number;
}) {
  const { t } = useTranslation("pools");
  const [progress, setProgress] = useState<CaptainProgress | null>(null);
  const [qr, setQr] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    fetchCaptainProgress(leagueId)
      .then((p) => live && setProgress(p))
      .catch((e: unknown) => console.error("pool progress failed", e));
    return () => {
      live = false;
    };
  }, [leagueId]);

  const moved = Boolean(progress?.moved_at);

  // QR code of the invite for captains on a computer (or a poster in the office kitchen). Drawn on this device.
  useEffect(() => {
    if (!moved) return;
    let live = true;
    void import("qrcode")
      .then((QR) =>
        QR.toDataURL(poolInviteUrl(inviteCode, "qr"), {
          margin: 1,
          width: 480,
          errorCorrectionLevel: "M",
          color: { dark: "#0D0D0D", light: "#FFFFFF" },
        }),
      )
      .then((url) => live && setQr(url))
      .catch((e: unknown) => console.error("qr failed", e));
    return () => {
      live = false;
    };
  }, [moved, inviteCode]);

  async function copyDescription() {
    try {
      await navigator.clipboard.writeText(
        t("message.description", { url: poolInviteUrl(inviteCode, "description") }),
      );
      toast.success(t("captain.copied"));
      trackEvent("pool_move_shared", {
        channel: "copy",
        kind: "description",
        surface: "league_captain",
      });
    } catch {
      toast.error(t("errors.generic"));
    }
  }

  if (!moved || !progress) {
    return (
      <section className="card-surface mb-6 flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
        <p className="text-muted-foreground">{t("captain.another")}</p>
        <BringPoolButton surface="league_captain" variant="outline" size="sm">
          {t("captain.anotherCta")}
        </BringPoolButton>
      </section>
    );
  }

  const expected = progress.expected ?? progress.joined;
  const pct = joinedPercent(progress.joined, progress.expected);
  const nudge = shouldNudge(progress);
  const showCount = showsMemberCount(progress.joined);

  return (
    <section className="card-surface mb-6 p-5" aria-labelledby="pool-captain-title">
      <p className="text-xs font-bold text-primary">{t("captain.kicker")}</p>
      <h2 id="pool-captain-title" className="mt-1 font-display text-lg font-extrabold tnum">
        {showCount
          ? t("captain.progress", { count: progress.joined, expected })
          : t("captain.progressNew")}
      </h2>
      {showCount && (
        <Progress value={pct} className="mt-3 h-2" aria-label={t("captain.progressLabel")} />
      )}
      {expected > maxMembers && (
        <p className="mt-3 text-sm text-muted-foreground">
          {t("captain.capNote", { max: maxMembers, expected })}
        </p>
      )}

      {nudge && (
        <div className="rounded-2xl mt-4 border border-primary/40 bg-primary/5 p-4">
          <p className="font-semibold">{t("captain.nudgeTitle")}</p>
          <p className="mt-1 text-sm text-muted-foreground">{t("captain.nudgeBody")}</p>
          <Button asChild size="sm" className="mt-3">
            <a
              href={whatsappUrl(
                t(showCount ? "message.nudge" : "message.nudgeNew", {
                  count: progress.joined,
                  name: leagueName,
                  url: poolInviteUrl(inviteCode, "nudge"),
                }),
              )}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                trackEvent("pool_move_shared", {
                  channel: "whatsapp",
                  kind: "nudge",
                  surface: "league_captain",
                })
              }
            >
              <Share2 className="size-4" aria-hidden /> {t("captain.nudgeCta")}
            </a>
          </Button>
        </div>
      )}

      {qr && (
        <div className="mt-5 hidden items-center gap-5 border border-border p-4 md:flex">
          <img
            src={qr}
            alt={t("captain.qrAlt", { name: leagueName })}
            width={160}
            height={160}
            className="size-40 shrink-0 bg-white"
          />
          <div>
            <p className="font-semibold">{t("captain.qrTitle")}</p>
            <p className="mt-1 text-sm text-muted-foreground">{t("captain.qrBody")}</p>
            <Button asChild size="sm" variant="outline" className="mt-3">
              <a
                href={qr}
                download={`puntr-${leagueName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-qr.png`}
                onClick={() =>
                  trackEvent("pool_move_shared", {
                    channel: "qr",
                    kind: "qr",
                    surface: "league_captain",
                  })
                }
              >
                <Download className="size-4" aria-hidden /> {t("captain.qrDownload")}
              </a>
            </Button>
          </div>
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <Button asChild size="sm" variant={nudge ? "outline" : "default"}>
          <a
            href={whatsappUrl(
              t("message.move", { name: leagueName, url: poolInviteUrl(inviteCode, "move") }),
            )}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() =>
              trackEvent("pool_move_shared", {
                channel: "whatsapp",
                kind: "move",
                surface: "league_captain",
              })
            }
          >
            <Share2 className="size-4" aria-hidden /> {t("captain.share")}
          </a>
        </Button>
        <Button size="sm" variant="outline" onClick={() => void copyDescription()}>
          <Link2 className="size-4" aria-hidden /> {t("captain.copyDescription")}
        </Button>
      </div>
    </section>
  );
}
