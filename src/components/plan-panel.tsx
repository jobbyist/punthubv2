import { useTranslation } from "react-i18next";

import { useAsync } from "@/hooks/use-async";
import { fetchAllowance } from "@/lib/allowance";
import { PACKS, PRO_MONTHLY_PRICE } from "@/lib/economics";
import { formatDate, money } from "@/lib/format";
import { openTopUp } from "@/lib/topup";
import { LOW_CREDITS } from "@/lib/plan-catalog";

/** The month's included credits: what is left, where the rest went, and what the same would have cost in packs. */
export function PlanPanel({ nonce = 0, footer }: { nonce?: number; footer?: React.ReactNode }) {
  const { t } = useTranslation("plans");
  const { data: a } = useAsync(() => fetchAllowance(), [nonce]);
  if (!a?.plan) return null;
  const spent = Math.max(0, a.allowance - a.left);
  const share = a.allowance ? a.left / a.allowance : 0;
  const rate = Math.min(...PACKS.map((p) => p.price / p.credits));
  const used = [...a.used].filter((u) => u.credits > 0).sort((x, y) => y.credits - x.credits);
  const date = a.resetsAt ? formatDate(a.resetsAt) : "";
  return (
    <div className="space-y-4">
      <section className="stage rounded-3xl p-5" aria-labelledby="plan-panel">
        <div className="flex items-center justify-between gap-3">
          <h2 id="plan-panel" className="text-base font-bold">
            {t(`panel.name.${a.plan}`)}
          </h2>
          {a.plan === "pro" && (
            <span className="text-sm text-muted-foreground">
              {t("panel.price", { price: money(PRO_MONTHLY_PRICE) })}
            </span>
          )}
        </div>
        <p className="mt-4 flex items-end gap-3">
          <b className="font-display text-6xl font-extrabold leading-[.85] tnum">{a.left}</b>
          <span className="text-[15px] leading-snug text-muted-foreground tnum">
            {t("panel.left", { count: a.allowance, date })}
          </span>
        </p>
        <div
          role="img"
          aria-label={t("panel.bar", { left: a.left, count: a.allowance })}
          className="mt-4 h-3 overflow-hidden rounded-full bg-pitch-line"
        >
          <div
            className="puntr-grow-x h-full origin-left rounded-full bg-volt"
            style={{ width: `${share * 100}%` }}
          />
        </div>
        {a.balance > 0 && (
          <p className="mt-3 text-sm text-muted-foreground tnum">
            {t("panel.extra", { count: a.balance })}
          </p>
        )}
      </section>

      {used.length > 0 && (
        <section className="rounded-3xl bg-card p-5">
          <h3 className="font-display text-lg font-extrabold">
            {t("panel.went", { count: spent })}
          </h3>
          <ul className="mt-2 divide-y divide-border">
            {used.map((u) => (
              <li
                key={u.feature}
                className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-2 py-2.5"
              >
                <span className="text-[15px]">{t(`use.${u.feature}`, { count: u.uses })}</span>
                <b className="tnum">{u.credits}</b>
                <span className="col-span-2 h-1.5 rounded-full bg-muted">
                  <span
                    className="puntr-grow-x block h-full origin-left rounded-full bg-primary"
                    style={{ width: `${Math.min(100, (u.credits / Math.max(1, spent)) * 100)}%` }}
                  />
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {a.plan === "pro" && (
        <section className="rounded-3xl bg-mint p-5 text-mint-ink">
          <h3 className="text-[17px] font-bold">
            {t("panel.worth", {
              count: a.allowance,
              price: money(Math.floor(a.allowance * rate)),
            })}
          </h3>
          <p className="mt-1 text-sm leading-relaxed">{t("panel.also")}</p>
        </section>
      )}

      <section className="divide-y divide-border rounded-3xl bg-card px-5">
        <button
          type="button"
          onClick={() => openTopUp({ placement: "plan" })}
          className="flex min-h-14 w-full items-center justify-between gap-3 text-left text-base font-semibold"
        >
          {t("panel.topUp")}
          <span className="text-primary tnum">
            {t("panel.from", { price: money(PACKS[0].price) })}
          </span>
        </button>
        <p className="flex min-h-14 items-center justify-between gap-3 text-base font-semibold">
          {t("panel.low")}
          <span className="font-medium text-muted-foreground tnum">
            {t("panel.lowAt", { count: LOW_CREDITS })}
          </span>
        </p>
        {footer}
      </section>
    </div>
  );
}
