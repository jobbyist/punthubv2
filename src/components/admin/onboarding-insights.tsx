import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import {
  adminOnboardingInsights,
  type OnboardingInsightRow,
} from "@/lib/onboarding-insights.functions";

export function OnboardingInsights({ days }: { days: number }) {
  const { t } = useTranslation("admin");
  const [rows, setRows] = useState<OnboardingInsightRow[]>([]);
  useEffect(() => {
    let live = true;
    void adminOnboardingInsights({ data: { days } })
      .then((r) => live && setRows(r ?? []))
      .catch(() => live && setRows([]));
    return () => {
      live = false;
    };
  }, [days]);
  return (
    <section className="border border-border p-4">
      <h2 className="font-display text-lg font-bold">{t("analytics.onboarding.title")}</h2>
      <p className="mt-1 text-xs text-muted-foreground">{t("analytics.onboarding.body")}</p>
      {rows.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">{t("analytics.onboarding.none")}</p>
      ) : (
        <ul className="mt-3 divide-y divide-border text-sm">
          {rows.map((r) => (
            <li key={r.label} className="flex justify-between gap-3 py-1.5">
              <span className="min-w-0 break-words">{r.label}</span>
              <span className="tnum font-semibold">{r.members}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
