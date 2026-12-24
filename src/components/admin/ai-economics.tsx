import { useTranslation } from "react-i18next";

import { useAsync } from "@/hooks/use-async";
import { supabase } from "@/integrations/supabase/client";
import { PRO_MONTHLY_PRICE, proWorstMargin } from "@/lib/economics";
import { money } from "@/lib/format";

type Economics = {
  fx: number;
  floor: number;
  features: {
    feature: string;
    title: string;
    credits: number;
    gets: number;
    costs: number;
    keeps: number;
    paid_uses: number;
    pro_uses: number;
  }[];
  budget: { usd: number; spent_usd: number; base_usd: number; share: number; sales_rand: number };
  allowance: { pro: number; annual_pass: number; welcome: number };
  at_limit: number;
};

async function load(): Promise<Economics> {
  const { data, error } = await supabase.rpc("admin_ai_economics" as never);
  if (error) throw error;
  return data as unknown as Economics;
}

const rand = (v: number) => `R${v.toFixed(2)}`;
const pct = (v: number) => `${Math.round(v * 100)}%`;

/** What every paid AI feature earns and costs, and how much of this month's AI budget is left. Read only. */
export function AiEconomics() {
  const { t } = useTranslation("punt-ai");
  const { data } = useAsync(load, []);
  if (!data) return null;
  const under = data.features.filter((f) => f.keeps < data.floor);
  const used = data.budget.usd > 0 ? Math.min(1, data.budget.spent_usd / data.budget.usd) : 0;
  return (
    <section className="space-y-4" aria-labelledby="ai-economics">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="ai-economics" className="font-display text-2xl font-extrabold">
            {t("economics.title")}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("economics.fx", { rate: data.fx })}
          </p>
        </div>
        <span
          className={`rounded-full px-4 py-2 text-sm font-semibold ${under.length ? "bg-destructive text-destructive-foreground" : "bg-mint text-mint-ink"}`}
        >
          {under.length
            ? t("economics.under", { names: under.map((f) => f.title).join(", ") })
            : t("economics.ok", { floor: pct(data.floor) })}
        </span>
      </div>
      <div className="grid gap-4 lg:grid-cols-[1.45fr_1fr]">
        <div className="overflow-x-auto rounded-3xl bg-card p-5">
          <table className="w-full min-w-[34rem] text-left text-sm tnum">
            <thead className="text-[13px] text-muted-foreground">
              <tr>
                {(["feature", "credits", "gets", "costs", "keeps", "uses"] as const).map((c) => (
                  <th key={c} scope="col" className="pb-2 pr-3 font-medium">
                    {t(`economics.col.${c}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.features.map((f) => (
                <tr key={f.feature}>
                  <th scope="row" className="py-2.5 pr-3 font-medium">
                    {f.title}
                  </th>
                  <td className="pr-3">{f.credits}</td>
                  <td className="pr-3">{rand(f.gets)}</td>
                  <td className="pr-3">{rand(f.costs)}</td>
                  <td className="pr-3 font-bold">{pct(f.keeps)}</td>
                  <td>{f.paid_uses + f.pro_uses}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-[13px] leading-relaxed text-muted-foreground">
            {t("economics.note")}
          </p>
        </div>
        <div className="space-y-4">
          <div className="stage rounded-3xl p-5">
            <h3 className="font-display text-lg font-extrabold">{t("economics.budget")}</h3>
            <p className="mt-2 text-sm text-muted-foreground tnum">
              {t("economics.spent", {
                spent: data.budget.spent_usd.toFixed(2),
                total: data.budget.usd.toFixed(2),
              })}
            </p>
            <div className="mt-2 h-3 overflow-hidden rounded-full bg-pitch-line">
              <div
                className="puntr-grow-x h-full origin-left rounded-full bg-volt"
                style={{ width: `${used * 100}%` }}
              />
            </div>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground tnum">
              {t("economics.grows", {
                base: data.budget.base_usd,
                share: pct(data.budget.share),
                sales: money(data.budget.sales_rand),
              })}
            </p>
          </div>
          <div className="rounded-3xl bg-card p-5">
            <h3 className="font-display text-lg font-extrabold">{t("economics.pro")}</h3>
            <p className="mt-2 text-sm leading-relaxed tnum">
              {t("economics.proBody", {
                credits: data.allowance.pro,
                keeps: pct(proWorstMargin(data.allowance.pro, data.fx)),
                price: money(PRO_MONTHLY_PRICE),
                pass: data.allowance.annual_pass,
                limit: data.at_limit,
              })}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
