import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { Switch } from "@/components/ui/switch";
import {
  dmErrorCode,
  fetchDmSettings,
  saveDmSettings,
  type DmSettings,
} from "@/lib/direct-messages";

const ROWS = [
  { key: "allow_league", copy: "league" },
  { key: "allow_pro_tipster", copy: "proTipster" },
] as const satisfies readonly { key: keyof DmSettings; copy: string }[];

/** Who may message me: two switches, both off by default. Used in Account > Privacy and on first visit to Messages. */
export function DmSwitches({
  userId,
  onSaved,
}: {
  userId: string;
  onSaved?: (s: DmSettings) => void;
}) {
  const { t } = useTranslation("messages");
  const [settings, setSettings] = useState<DmSettings | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    fetchDmSettings(userId)
      .then((s) => live && setSettings(s))
      .catch(() => live && toast.error(t("error.generic")));
    return () => {
      live = false;
    };
  }, [userId, t]);

  async function change(next: DmSettings) {
    const previous = settings;
    setSettings(next);
    setBusy(true);
    try {
      await saveDmSettings(next);
      toast.success(t("settings.saved"));
      onSaved?.(next);
    } catch (error) {
      setSettings(previous);
      const code = dmErrorCode(error instanceof Error ? error.message : undefined);
      toast.error(code === "dm_not_allowed" ? t("settings.notAllowed") : t("settings.error"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ul className="divide-y divide-border">
      {ROWS.map((r) => (
        <li key={r.key} className="flex min-h-18 items-center justify-between gap-4 py-3">
          <label htmlFor={`dm-${r.key}`} className="min-w-0 cursor-pointer">
            <span className="block text-base font-bold leading-snug">
              {t(`settings.${r.copy}`)}
            </span>
            <span
              id={`dm-${r.key}-note`}
              className="mt-0.5 block text-sm leading-snug text-muted-foreground"
            >
              {t(`settings.${r.copy}Note`)}
            </span>
          </label>
          <Switch
            id={`dm-${r.key}`}
            aria-describedby={`dm-${r.key}-note`}
            checked={settings?.[r.key] ?? false}
            disabled={busy || settings === null}
            onCheckedChange={(v) => settings && void change({ ...settings, [r.key]: v })}
            className="h-8 w-14 [&>span]:size-7 [&>span]:data-[state=checked]:translate-x-6"
          />
        </li>
      ))}
    </ul>
  );
}
