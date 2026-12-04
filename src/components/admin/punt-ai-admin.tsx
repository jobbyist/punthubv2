import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useAsync } from "@/hooks/use-async";
import { adminPuntAiOverview, adminSetPuntAiEnabled } from "@/lib/punt-ai-member.functions";

export function PuntAiAdmin() {
  const { t } = useTranslation("punt-ai");
  const [version, setVersion] = useState(0);
  const { data } = useAsync(() => adminPuntAiOverview(), [version]);

  if (!data) return <p className="text-sm text-muted-foreground">{t("admin.loading")}</p>;

  const toggle = async () => {
    const result = await adminSetPuntAiEnabled({ data: { enabled: !data.enabled } });
    if (!result.ok) toast.error(t("admin.saveFailed"));
    setVersion((v) => v + 1);
  };

  const stats: [string, string | number][] = [
    [t("admin.questions"), data.questions],
    [t("admin.members"), data.members],
    [t("admin.completed"), data.completed],
    [t("admin.failed"), data.failed],
    [t("admin.credits"), data.credits],
    [t("admin.ratings"), `${data.up} / ${data.down}`],
    [t("admin.speed"), `${(data.averageMs / 1000).toFixed(1)} s`],
    [t("admin.spend"), `US$${data.spendUsd.toFixed(2)} / US$${data.monthlyCeilingUsd}`],
    [t("admin.daily"), `US$${data.dailyCeilingUsd}`],
    [t("admin.upgrades"), `${data.upgradeClicks} / ${data.upgradeShown}`],
    [t("admin.harm"), data.harmResponses],
    [t("admin.deletions"), data.historyDeletions],
    [t("admin.stored"), data.storedChats],
  ];

  return (
    <div className="space-y-5">
      <section className="card-surface flex flex-wrap items-center justify-between gap-3 p-5">
        <p className="font-semibold">{t(data.enabled ? "admin.on" : "admin.off")}</p>
        <Button variant={data.enabled ? "outline" : "default"} onClick={() => void toggle()}>
          {t(data.enabled ? "admin.switchOff" : "admin.switchOn")}
        </Button>
      </section>
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {stats.map(([label, value]) => (
          <div key={label} className="card-surface p-4">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="tnum mt-1 text-xl font-bold">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
