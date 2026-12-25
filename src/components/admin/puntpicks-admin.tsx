import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAsync } from "@/hooks/use-async";
import { getPuntPicksAdmin, setPuntPicksAdmin } from "@/lib/puntpicks.functions";

/** Admin > PUNT AI: the PuntPicks switch, caps and this month's spend against its own budget family. */
export function PuntPicksAdmin() {
  const { t } = useTranslation("puntpicks");
  const [version, setVersion] = useState(0);
  const { data } = useAsync(() => getPuntPicksAdmin(), [version]);
  const [maxPerRun, setMaxPerRun] = useState("5");
  const [dailyCap, setDailyCap] = useState("10");
  const [dailyDeep, setDailyDeep] = useState("12");
  useEffect(() => {
    if (!data) return;
    setMaxPerRun(String(data.settings.maxPerRun));
    setDailyCap(String(data.settings.dailyCap));
    setDailyDeep(String(data.settings.dailyDeep));
  }, [data]);
  if (!data) return null;

  const save = async (enabled: boolean) => {
    try {
      await setPuntPicksAdmin({
        data: {
          enabled,
          maxPerRun: Number(maxPerRun),
          dailyCap: Number(dailyCap),
          dailyDeep: Number(dailyDeep),
        },
      });
      toast.success(t("admin.saved"));
    } catch {
      toast.error(t("admin.saveFailed"));
    }
    setVersion((v) => v + 1);
  };
  const share = data.ceilingUsd > 0 ? Math.min(100, (data.spentUsd / data.ceilingUsd) * 100) : 0;

  return (
    <section className="border border-border p-4" aria-labelledby="pp-admin">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 id="pp-admin" className="text-sm font-bold">
            {t("admin.title")}
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            {t(data.settings.enabled ? "admin.on" : "admin.off")}
          </p>
        </div>
        <Button
          variant={data.settings.enabled ? "outline" : "default"}
          onClick={() => {
            if (!data.settings.enabled && !window.confirm(t("admin.confirmOn"))) return;
            void save(!data.settings.enabled);
          }}
        >
          {t(data.settings.enabled ? "admin.switchOff" : "admin.switchOn")}
        </Button>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {(
          [
            ["maxPerRun", maxPerRun, setMaxPerRun],
            ["dailyCap", dailyCap, setDailyCap],
            ["dailyDeep", dailyDeep, setDailyDeep],
          ] as const
        ).map(([key, value, set]) => (
          <div key={key}>
            <Label htmlFor={`pp-${key}`}>{t(`admin.${key}`)}</Label>
            <Input
              id={`pp-${key}`}
              type="number"
              min={0}
              value={value}
              onChange={(e) => set(e.target.value)}
              className="mt-1"
            />
          </div>
        ))}
      </div>
      <Button
        variant="outline"
        size="sm"
        className="mt-3"
        onClick={() => void save(data.settings.enabled)}
      >
        {t("admin.saveCaps")}
      </Button>
      <dl className="tnum mt-4 grid grid-cols-2 gap-2 text-sm sm:grid-cols-5">
        {(
          [
            ["runs", data.runs],
            ["drafts", data.drafts],
            ["locked", data.locked],
            ["researches", data.researches],
            ["spend", `US$${data.spentUsd.toFixed(2)} / US$${data.ceilingUsd.toFixed(0)}`],
          ] as const
        ).map(([key, value]) => (
          <div key={key} className="border border-border p-2">
            <dt className="text-xs text-muted-foreground">{t(`admin.stat.${key}`)}</dt>
            <dd className="font-bold">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-3 h-2 w-full bg-muted" role="presentation">
        <div
          className={share >= 80 ? "h-2 bg-destructive" : "h-2 bg-primary"}
          style={{ width: `${share}%` }}
        />
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{t("admin.help")}</p>
    </section>
  );
}
