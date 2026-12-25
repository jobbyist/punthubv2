import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  DM_RETENTION_DAYS,
  dmErrorCode,
  fetchBlocks,
  fetchDmPlatformStatus,
  fetchDmSettings,
  saveDmSettings,
  unblockMember,
  type DmBlock,
  type DmSettings,
} from "@/lib/direct-messages";

/**
 * Account > Privacy: who may message me (both off by default), and the members I have blocked. Shows a short note
 * instead while direct messages are not switched on for the platform.
 */
export function DmSettingsPanel({ userId }: { userId: string }) {
  const { t } = useTranslation("messages");
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [settings, setSettings] = useState<DmSettings>({
    allow_pro_tipster: false,
    allow_league: false,
  });
  const [blocks, setBlocks] = useState<DmBlock[]>([]);
  const [retentionDays, setRetentionDays] = useState(DM_RETENTION_DAYS);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    fetchDmSettings(userId)
      .then(setSettings)
      .catch(() => undefined);
    fetchBlocks()
      .then(setBlocks)
      .catch(() => undefined);
  }, [userId]);

  useEffect(() => {
    void fetchDmPlatformStatus().then((s) => {
      setEnabled(s.enabled);
      setRetentionDays(s.retentionDays);
    });
    load();
  }, [load]);

  async function change(next: DmSettings) {
    const previous = settings;
    setSettings(next);
    setBusy(true);
    try {
      await saveDmSettings(next);
      toast.success(t("settings.saved"));
    } catch (error) {
      setSettings(previous);
      const code = dmErrorCode(error instanceof Error ? error.message : undefined);
      toast.error(code === "dm_not_allowed" ? t("settings.notAllowed") : t("settings.error"));
    } finally {
      setBusy(false);
    }
  }

  async function unblock(b: DmBlock) {
    try {
      await unblockMember(b.user_id);
      toast.success(t("settings.unblocked", { username: b.username }));
      load();
    } catch {
      toast.error(t("settings.error"));
    }
  }

  const rows: Array<{ key: keyof DmSettings; label: string; note: string }> = [
    {
      key: "allow_pro_tipster",
      label: t("settings.proTipster"),
      note: t("settings.proTipsterNote"),
    },
    { key: "allow_league", label: t("settings.league"), note: t("settings.leagueNote") },
  ];

  return (
    <section id="messages" className="card-surface mt-6 scroll-mt-24 p-5">
      <h2 className="text-lg">{t("settings.title")}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{t("settings.body")}</p>
      {enabled === false && <p className="mt-3 text-sm font-medium">{t("settings.off")}</p>}
      <div className="mt-4 grid gap-4">
        {rows.map((r) => (
          <div key={r.key} className="flex items-start gap-3">
            <Checkbox
              id={`dm-${r.key}`}
              checked={settings[r.key]}
              disabled={busy}
              onCheckedChange={(v) => void change({ ...settings, [r.key]: v === true })}
              className="mt-0.5"
            />
            <div>
              <Label htmlFor={`dm-${r.key}`} className="text-sm font-semibold leading-snug">
                {r.label}
              </Label>
              <p className="mt-1 text-xs text-muted-foreground">{r.note}</p>
            </div>
          </div>
        ))}
      </div>
      <p className="mt-4 text-xs text-muted-foreground">
        {t("settings.privacy", { days: retentionDays })}
      </p>

      <h3 className="mt-6 text-sm font-semibold">{t("settings.blockedTitle")}</h3>
      {blocks.length === 0 ? (
        <p className="mt-1 text-sm text-muted-foreground">{t("settings.blockedEmpty")}</p>
      ) : (
        <ul className="mt-2 grid gap-2">
          {blocks.map((b) => (
            <li
              key={b.user_id}
              className="flex items-center justify-between gap-3 rounded-xl border border-border p-2 pl-3"
            >
              <span className="truncate text-sm">{b.username}</span>
              <Button
                variant="outline"
                size="sm"
                className="min-h-11 rounded-full"
                onClick={() => void unblock(b)}
              >
                {t("settings.unblock")}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
