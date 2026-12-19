import { Check } from "lucide-react";
import { useTranslation } from "react-i18next";

import { paygEntries, planEntries } from "@/lib/plan-catalog";
import { usePhase } from "@/lib/phase";
import { usePuntPicksPublic } from "@/hooks/use-puntpicks-public";
import { puntPicksIsNew } from "@/lib/puntpicks";

/** Everything credits can buy, or everything Puntr Pro includes, each with its fair-use limit. */
export function PlanFeatures({ plan }: { plan: "payg" | "pro" }) {
  const { t } = useTranslation("plans");
  // Re-render at phase changes so a release appears without a reload.
  usePhase();
  const puntPicksOn = usePuntPicksPublic();
  // PuntPicks is listed only once it is switched on, so the table never sells a benefit that is not built.
  const entries = (plan === "payg" ? paygEntries() : planEntries()).filter(
    (e) => e.key !== "puntPicks" || puntPicksOn,
  );
  return (
    <ul className="mt-3 space-y-2.5">
      {entries.map((e) => (
        <li key={e.key} className="flex items-start gap-2 text-sm">
          <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          <span>
            <span className="font-semibold">{t(`catalog.${e.key}.name`)}</span>
            {e.key === "puntPicks" && puntPicksIsNew() && (
              <span className="rounded-full ml-2 bg-primary px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-primary-foreground">
                {t("catalog.newTag")}
              </span>
            )}
            <span className="block text-xs text-muted-foreground">
              {t(`catalog.${e.key}.${plan}`, e.values)}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}
