import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { useAsync } from "@/hooks/use-async";
import { PACKS, PRO_MONTHLY_PRICE } from "@/lib/economics";
import { formatDate, money } from "@/lib/format";
import { PAST_MEETINGS_CREDITS, PRO_CREDITS } from "@/lib/plan-catalog";
import { PUNT_AI_LIVE_CREDIT_COST } from "@/lib/punt-ai.logic";
import { PAID_FEATURES_AT, usePhase } from "@/lib/phase";
import { BUILDER, builderReleased } from "@/lib/slips/builder";
import { DEEP_STATS_CREDITS, SLIP_AI_CREDITS, SLIP_LIMITS } from "@/lib/slips/limits";
import { getSlipAccess } from "@/lib/slips/slips.functions";

/** The signed-in member's converter allowance today. */
function SlipUsage() {
  const { t } = useTranslation("plans");
  const access = useAsync(() => getSlipAccess(), []);
  const a = access.data;
  if (!a) return null;
  return (
    <p
      role="status"
      className="rounded-2xl border border-border bg-primary-soft/50 p-3 text-sm tnum"
    >
      {a.plan === "payg"
        ? t("usage.payg", { balance: a.balance, cost: SLIP_AI_CREDITS })
        : a.plan === "free"
          ? t("usage.free", { cost: SLIP_AI_CREDITS })
          : a.plan === "pro"
            ? t("usage.pro", { left: a.left, allowance: a.allowance, cost: SLIP_AI_CREDITS })
            : t("usage.open", { used: a.aiUsed, cap: a.aiCap })}
    </p>
  );
}

/**
 * Pay-As-You-Go prices and Puntr Pro limits. `full` includes the credit packs; the compact form is for pages
 * where the converter is used or the account is managed. Pass `usage` only for signed-in members.
 */
export function PlanLimits({
  full = false,
  usage = false,
  link = true,
  className = "",
}: {
  full?: boolean;
  usage?: boolean;
  /** The link to /pricing, off on that page itself. */
  link?: boolean;
  className?: string;
}) {
  const { t } = useTranslation("plans");
  const { paidLive } = usePhase();
  const date = formatDate(PAID_FEATURES_AT);
  const rows = [
    {
      key: "manual",
      free: t("cell.included"),
      payg: t("cell.included"),
      pro: t("cell.included"),
    },
    {
      key: "slip",
      free: t("cell.none"),
      payg: t("cell.credits", { count: SLIP_AI_CREDITS }),
      pro: t("cell.fromAllowance", { count: SLIP_AI_CREDITS }),
    },
    ...(builderReleased(Date.now())
      ? [
          {
            key: "builderLive" as const,
            free: t("cell.none"),
            payg: t("cell.credits", { count: BUILDER.credits }),
            pro: t("cell.fromAllowance", { count: BUILDER.credits }),
          },
        ]
      : []),
    {
      key: "puntAi" as const,
      free: t("cell.none"),
      payg: t("cell.credits", { count: PUNT_AI_LIVE_CREDIT_COST }),
      pro: t("cell.fromAllowance", { count: PUNT_AI_LIVE_CREDIT_COST }),
    },
    {
      key: "pastMeetings" as const,
      free: t("cell.none"),
      payg: t("cell.credits", { count: PAST_MEETINGS_CREDITS }),
      pro: t("cell.fromAllowance", { count: PAST_MEETINGS_CREDITS }),
    },
    {
      key: "deepStats",
      free: t("cell.none"),
      payg: t("cell.perDayUnlock", { count: DEEP_STATS_CREDITS }),
      pro: t("cell.included"),
    },
  ];

  return (
    <section className={`card-surface p-5 ${className}`} aria-labelledby="plan-limits">
      <h2 id="plan-limits" className="font-display text-lg font-bold">
        {t("title")}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {paidLive
          ? t("introLive", { allowance: PRO_CREDITS })
          : t("introSoon", { date, count: SLIP_LIMITS.aiPerDay })}
      </p>
      {usage && (
        <div className="mt-3">
          <SlipUsage />
        </div>
      )}
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[20rem] text-left text-sm">
          <thead className="bg-muted text-xs text-muted-foreground">
            <tr>
              <th scope="col" className="p-2">
                {t("col.feature")}
              </th>
              <th scope="col" className="p-2">
                {t("col.free")}
              </th>
              <th scope="col" className="p-2">
                {t("col.payg")}
              </th>
              <th scope="col" className="p-2">
                {t("col.pro", { price: money(PRO_MONTHLY_PRICE) })}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((r) => (
              <tr key={r.key}>
                <th scope="row" className="p-2 font-medium">
                  {t(`row.${r.key}`)}
                </th>
                <td className="p-2 tnum">{r.free}</td>
                <td className="p-2 tnum">{r.payg}</td>
                <td className="p-2 tnum">{r.pro}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {full && (
        <ul className="mt-3 divide-y divide-border border border-border text-sm">
          {PACKS.map((p) => (
            <li key={p.name} className="flex justify-between gap-3 px-3 py-2">
              <span className="font-medium">{t(`pack.${p.name}`)}</span>
              <span className="tnum">
                {money(p.price)} · {t("cell.credits", { count: p.credits })}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-xs text-muted-foreground">
        {t("fine", { minute: SLIP_LIMITS.perMinute, day: SLIP_LIMITS.perDay })}
      </p>
      {!full && link && (
        <Button asChild variant="outline" size="sm" className="mt-3">
          <Link to="/pricing">{t("seePricing")}</Link>
        </Button>
      )}
    </section>
  );
}
