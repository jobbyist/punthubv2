import { Check } from "lucide-react";
import { useTranslation } from "react-i18next";

import { paygEntries, planEntries } from "@/lib/plan-catalog";
import { usePhase } from "@/lib/phase";

/** Everything credits can buy, or everything Puntr Pro includes, each with its fair-use limit. */
export function PlanFeatures({ plan }: { plan: "payg" | "pro" }) {
  const { t } = useTranslation("plans");
  // Re-render at phase changes so a release appears without a reload.
  usePhase();
  const entries = plan === "payg" ? paygEntries() : planEntries();
  return (
    <ul className="mt-3 space-y-2.5">
      {entries.map((e) => (
        <li key={e.key} className="flex items-start gap-2 text-sm">
          <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          <span>
            <span className="font-semibold">{t(`catalog.${e.key}.name`)}</span>
            <span className="block text-xs text-muted-foreground">
              {t(`catalog.${e.key}.${plan}`, e.values)}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}
