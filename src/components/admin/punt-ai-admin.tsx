import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { AiEconomics } from "@/components/admin/ai-economics";
import { PuntAiImprovements } from "@/components/admin/punt-ai-improvements";
import { PuntAiQuality } from "@/components/admin/punt-ai-quality";
import { PuntPicksAdmin } from "@/components/admin/puntpicks-admin";
import { PuntAiLogo } from "@/components/punt-ai-logo";
import { openPuntAi } from "@/lib/punt-ai-events";
import { Button } from "@/components/ui/button";
import { useAsync } from "@/hooks/use-async";
import {
  adminPuntAiOverview,
  adminSetPuntAiEnabled,
  adminSetPuntAiSponsors,
} from "@/lib/punt-ai-member.functions";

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

  const groups: { title: string; stats: [string, string | number][] }[] = [
    {
      title: t("admin.usage"),
      stats: [
        [t("admin.questions"), data.questions],
        [t("admin.members"), data.members],
        [t("admin.completed"), data.completed],
        [t("admin.failed"), data.failed],
        [t("admin.insights"), data.insightViews],
        [t("admin.speed"), `${(data.averageMs / 1000).toFixed(1)} s`],
      ],
    },
    {
      title: t("admin.quality"),
      stats: [
        [t("admin.ratings"), `${data.up} / ${data.down}`],
        [t("admin.upgrades"), `${data.upgradeClicks} / ${data.upgradeShown}`],
        [t("admin.credits"), data.credits],
        [t("admin.harm"), data.harmResponses],
        [t("admin.stored"), data.storedChats],
        [t("admin.deletions"), data.historyDeletions],
        [t("admin.feedback"), data.feedback.join(" / ")],
      ],
    },
  ];
  const spent = Math.min(100, (data.spendUsd / data.monthlyCeilingUsd) * 100);

  return (
    <div className="space-y-6">
      <section className="rounded-t-lg border-b-4 border-primary bg-ink p-4 text-ink-foreground sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <PuntAiLogo onInk />
          <span className="flex items-center gap-2 text-sm font-bold">
            <span className={`size-2 ${data.enabled ? "bg-primary" : "bg-ink-foreground/40"}`} />
            {t(data.enabled ? "admin.on" : "admin.off")}
          </span>
        </div>
        <div className="mt-5">
          <div className="tnum flex flex-wrap justify-between gap-2 text-xs">
            <span className="text-ink-foreground/70">{t("admin.spend")}</span>
            <span className="font-bold">
              US${data.spendUsd.toFixed(2)} / US${data.monthlyCeilingUsd}
            </span>
          </div>
          <div className="mt-2 h-2 bg-ink-foreground/15">
            <div className="h-full bg-primary" style={{ width: `${spent}%` }} />
          </div>
          <p className="tnum mt-2 text-xs text-ink-foreground/70">
            {t("admin.daily")}: US${data.dailyCeilingUsd}
          </p>
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          <Button onClick={() => openPuntAi()}>{t("notch.open")}</Button>
          <Button
            variant="outline"
            className="border-ink-foreground/40 bg-transparent text-ink-foreground hover:bg-ink-foreground/10 hover:text-ink-foreground"
            onClick={() => void toggle()}
          >
            {t(data.enabled ? "admin.switchOff" : "admin.switchOn")}
          </Button>
        </div>
      </section>
      <AiEconomics />
      {groups.map((group) => (
        <section key={group.title}>
          <h3 className="mb-2 text-sm font-extrabold uppercase tracking-wide">{group.title}</h3>
          <dl className="grid grid-cols-2 gap-px border border-border bg-border lg:grid-cols-3">
            {group.stats.map(([label, value]) => (
              <div key={label} className="bg-background p-4">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="tnum mt-1 font-display text-2xl font-extrabold">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
      <section className="border border-border p-4">
        <h3 className="mb-3 text-sm font-bold">{t("admin.actions")}</h3>
        <table className="tnum w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-muted-foreground">
              <th className="py-1 font-medium">{t("admin.action")}</th>
              <th className="py-1 text-right font-medium">{t("admin.shown")}</th>
              <th className="py-1 text-right font-medium">{t("admin.pressed")}</th>
            </tr>
          </thead>
          <tbody>
            {data.actions.map((row) => (
              <tr key={row.action} className="border-t border-border">
                <td className="py-1">{t(`action.${row.action}`, { team: "…" })}</td>
                <td className="py-1 text-right">{row.shown}</td>
                <td className="py-1 text-right">{row.clicks}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="border border-border p-4">
        <h3 className="text-sm font-bold">{t("admin.sponsors")}</h3>
        <p className="mt-1 text-xs text-muted-foreground">{t("admin.sponsorsHelp")}</p>
        <Button
          variant="outline"
          className="mt-3"
          onClick={async () => {
            if (!data.sponsors && !window.confirm(t("admin.sponsorsConfirm"))) return;
            const result = await adminSetPuntAiSponsors({ data: { enabled: !data.sponsors } });
            if (!result.ok) toast.error(t("admin.saveFailed"));
            setVersion((v) => v + 1);
          }}
        >
          {t(data.sponsors ? "admin.sponsorsOff" : "admin.sponsorsOn")}
        </Button>
      </section>
      <PuntPicksAdmin />
      <PuntAiQuality />
      <PuntAiImprovements />
      {data.comments.length > 0 && (
        <section>
          <h3 className="mb-2 text-sm font-extrabold uppercase tracking-wide">
            {t("admin.comments")}
          </h3>
          <ul className="divide-y divide-border border border-border text-sm">
            {data.comments.map((entry, index) => (
              <li key={index} className="flex gap-3 p-3">
                <span aria-hidden="true">{["👎", "🙂", "🔥"][entry.score - 1]}</span>
                <span className="min-w-0 break-words">{entry.comment}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
