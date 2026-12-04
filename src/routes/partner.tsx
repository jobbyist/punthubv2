import { createFileRoute, Link } from "@tanstack/react-router";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { AccountPage, RequireMember } from "@/components/account-gate";
import { RgNotice } from "@/components/rg-notice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { headT } from "@/lib/i18n/head";
import { portalCsv, type Portal } from "@/lib/partners/portal";

export const Route = createFileRoute("/partner")({
  head: ({ match }) => {
    const t = headT(match.context.locale, "partner");
    return {
      meta: [
        { title: t("meta.title") },
        { name: "description", content: t("meta.description") },
        { name: "robots", content: "noindex,nofollow" },
      ],
    };
  },
  component: () => <RequireMember>{() => <PartnerDashboard />}</RequireMember>,
});

const day = (offset: number) =>
  new Date(Date.now() - offset * 86_400_000).toISOString().slice(0, 10);

/** Operator workspace. Which operator is shown is decided by the database from the signed-in account. */
function PartnerDashboard() {
  const { t } = useTranslation("partner");
  const [from, setFrom] = useState(() => day(29));
  const [to, setTo] = useState(() => day(0));
  const [data, setData] = useState<Portal | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    setFailed(false);
    void (supabase as unknown as SupabaseClient)
      .rpc("partner_portal", { p_from: from, p_to: to })
      .then(({ data: value, error }) => {
        if (!live) return;
        if (error) setFailed(true);
        else setData(value as Portal);
      });
    return () => {
      live = false;
    };
  }, [from, to]);

  const message = failed
    ? t("error")
    : !data
      ? t("loading")
      : data.state === "not_linked"
        ? t("notLinked")
        : data.state === "mfa_required"
          ? t("mfa")
          : data.state === "not_entitled"
            ? t("notEntitled")
            : null;
  const ok = !failed && data?.state === "ok" ? data : null;
  const totals = ok?.totals;
  const cards: [string, string][] = totals
    ? [
        [t("impressions"), String(totals.impressions)],
        [t("clicks"), String(totals.clicks)],
        [
          t("ctr"),
          totals.impressions ? `${((totals.clicks / totals.impressions) * 100).toFixed(2)}%` : "–",
        ],
        [t("unique"), String(totals.unique_clickers)],
        [t("registrations"), ok?.registrations ?? "–"],
        [t("confirmed"), ok?.confirmed?.periods ? String(ok.confirmed.registrations ?? 0) : "–"],
      ]
    : [];

  return (
    <AccountPage>
      <h1 className="text-3xl font-bold">{t("title")}</h1>
      <p className="text-sm font-semibold text-primary">{t("tagline")}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <label className="text-xs">
          {t("from")}
          <Input
            type="date"
            value={from}
            max={to}
            onChange={(e) => e.target.value && setFrom(e.target.value)}
          />
        </label>
        <label className="text-xs">
          {t("to")}
          <Input
            type="date"
            value={to}
            min={from}
            onChange={(e) => e.target.value && setTo(e.target.value)}
          />
        </label>
      </div>
      {message && (
        <div role="status" className="mt-4 border border-border p-4 text-sm">
          <p>{message}</p>
          {data?.state === "mfa_required" && (
            <Button asChild className="mt-3">
              <Link to="/account/security">{t("mfaCta")}</Link>
            </Button>
          )}
        </div>
      )}
      {ok && (
        <div className="mt-6 space-y-6">
          <p className="font-bold">
            {ok.partner} · {t(`tier.${ok.tier}`)}
            {ok.contract_end ? ` · ${t("contractEnd", { date: ok.contract_end })}` : ""}
          </p>
          <section>
            <h2 className="text-xl font-bold">{t("campaigns")}</h2>
            <ul className="mt-2 divide-y divide-border text-sm">
              {ok.campaigns.map((c, i) => (
                <li key={i} className="py-2">
                  {c.name} · {c.status.replace(/_/g, " ")}
                </li>
              ))}
              {!ok.campaigns.length && <li className="py-2">{t("none")}</li>}
            </ul>
          </section>
          {totals && (
            <section>
              <h2 className="text-xl font-bold">{t("analytics")}</h2>
              <dl className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {cards.map(([k, v]) => (
                  <div key={k} className="border border-border p-3">
                    <dt className="text-xs text-muted-foreground">{k}</dt>
                    <dd className="text-2xl font-bold tabular-nums">{v}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-2 text-xs text-muted-foreground">{t("note")}</p>
              {ok.daily?.length ? (
                <>
                  <table className="mt-3 w-full text-left text-sm">
                    <thead>
                      <tr>
                        <th>{t("day")}</th>
                        <th>{t("impressions")}</th>
                        <th>{t("clicks")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ok.daily.map((d) => (
                        <tr key={d.day} className="border-t border-border tabular-nums">
                          <td className="py-1">{d.day}</td>
                          <td>{d.impressions}</td>
                          <td>{d.clicks}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <Button
                    variant="outline"
                    className="mt-3"
                    onClick={() => {
                      const url = URL.createObjectURL(
                        new Blob([portalCsv(ok.daily ?? [])], { type: "text/csv" }),
                      );
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = `puntr-partner-${ok.from}-${ok.to}.csv`;
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                  >
                    {t("export")}
                  </Button>
                </>
              ) : (
                <p className="mt-2 text-sm">{t("none")}</p>
              )}
            </section>
          )}
          {ok.reports && (
            <section>
              <h2 className="text-xl font-bold">{t("reports")}</h2>
              <p className="text-xs text-muted-foreground">{t("reportsNote")}</p>
              <ul className="mt-2 text-sm">
                {ok.reports.map((m) => (
                  <li key={m}>{m.slice(0, 7)}</li>
                ))}
                {!ok.reports.length && <li>{t("none")}</li>}
              </ul>
            </section>
          )}
          {ok.standings && (
            <section>
              <h2 className="text-xl font-bold">{t("intelligence")}</h2>
              <table className="mt-2 w-full text-left text-sm">
                <thead>
                  <tr>
                    <th>{t("competition")}</th>
                    <th>{t("position")}</th>
                    <th>{t("team")}</th>
                    <th>{t("played")}</th>
                    <th>{t("points")}</th>
                  </tr>
                </thead>
                <tbody>
                  {ok.standings.map((s) => (
                    <tr key={`${s.competition}-${s.team}`} className="border-t border-border">
                      <td className="py-1">{s.competition}</td>
                      <td>{s.position}</td>
                      <td>{s.team}</td>
                      <td>{s.played}</td>
                      <td>{s.points}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}
        </div>
      )}
      <div className="mt-8">
        <RgNotice />
      </div>
    </AccountPage>
  );
}
