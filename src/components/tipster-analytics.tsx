import { Link } from "@tanstack/react-router";
import { openTopUp } from "@/lib/topup";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import { useAsync } from "@/hooks/use-async";
import { formatUnits, pct } from "@/lib/format";
import { fetchBreakdown, type Breakdown } from "@/lib/tipster-analytics";

const DIMS = ["market", "sport", "odds"] as const;

/** Included in Puntr Pro; Pay-As-You-Go credits unlock one tipster for the day. The database decides access. */
export function TipsterAnalytics({ tipsterId }: { tipsterId: string }) {
  const { t } = useTranslation("account");
  const { profile: me } = useSession();
  const [unlocked, setUnlocked] = useState<{ id: string; data: Breakdown } | null>(null);
  const [busy, setBusy] = useState(false);
  const loaded = useAsync(
    () => (me ? fetchBreakdown(tipsterId) : Promise.resolve(undefined)),
    [tipsterId, me?.id],
  );
  const data = unlocked?.id === tipsterId ? unlocked.data : loaded.data;

  async function unlock() {
    setBusy(true);
    try {
      setUnlocked({ id: tipsterId, data: await fetchBreakdown(tipsterId, true) });
    } catch {
      toast.error(t("analytics.error"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card-surface mt-6 p-5">
      <h2 className="text-lg">{t("analytics.title")}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{t("analytics.intro")}</p>
      {!me && <p className="mt-3 text-sm">{t("analytics.signIn")}</p>}
      {data?.locked && (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          {data.price !== null && data.balance >= data.price && (
            <Button size="sm" disabled={busy} onClick={() => void unlock()}>
              {t("analytics.unlock", { count: data.price })}
            </Button>
          )}
          <span className="text-sm tnum">{t("analytics.balance", { count: data.balance })}</span>
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              openTopUp({
                placement: "tipster_analytics",
                need: Math.max(0, (data.price ?? 0) - data.balance),
              })
            }
          >
            {t("topUp.open", { ns: "wallet" })}
          </Button>
          <Button asChild size="sm" variant="ghost">
            <Link to="/pricing">{t("analytics.pricing")}</Link>
          </Button>
        </div>
      )}
      {data && !data.locked && data.rows.length === 0 && (
        <p className="mt-3 text-sm text-muted-foreground">{t("analytics.empty")}</p>
      )}
      {data &&
        !data.locked &&
        DIMS.map((dim) => {
          const rows = data.rows.filter((r) => r.dim === dim);
          if (!rows.length) return null;
          return (
            <div key={dim} className="mt-4 overflow-x-auto">
              <h3 className="text-sm font-bold">{t(`analytics.dim.${dim}`)}</h3>
              <table className="mt-2 w-full min-w-[20rem] border border-border text-left text-sm">
                <thead className="bg-muted text-xs text-muted-foreground">
                  <tr>
                    {(["group", "settled", "winRate", "units", "roi"] as const).map((c) => (
                      <th key={c} scope="col" className="p-2">
                        {t(`analytics.col.${c}`)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((r) => (
                    <tr key={r.key}>
                      <th scope="row" className="p-2 font-medium">
                        {dim === "odds" ? t(`analytics.band.${r.key}`) : r.key.replace(/_/g, " ")}
                      </th>
                      <td className="p-2 tnum">{r.settled}</td>
                      <td className="p-2 tnum">{pct(r.wins / r.settled, 0)}</td>
                      <td className="p-2 tnum">{formatUnits(r.units)}</td>
                      <td className="p-2 tnum">{pct(r.roi, 1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        })}
    </section>
  );
}
