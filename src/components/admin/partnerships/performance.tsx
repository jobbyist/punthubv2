import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { reportPdf } from "@/lib/partners/pdf";
import {
  addDays,
  change,
  johannesburgToday,
  monthRange,
  parseConversions,
  previousPeriod,
  reportCsv,
  reportSections,
  REPORT_NOTE,
  type PartnerReport,
} from "@/lib/partners/report";
import { db, download, Field, field, panel, type PartnerData } from "./shared";

export function Performance({ store }: { store: PartnerData }) {
  const { data, run } = store;
  const today = johannesburgToday();
  const [partner, setPartner] = useState("");
  const [from, setFrom] = useState(addDays(today, -29));
  const [to, setTo] = useState(today);
  const [campaign, setCampaign] = useState("");
  const [placement, setPlacement] = useState("");
  const [windowDays, setWindowDays] = useState(30);
  const [report, setReport] = useState<PartnerReport | null>(null);
  const [before, setBefore] = useState<PartnerReport | null>(null);
  const [loading, setLoading] = useState(false);
  const selected =
    partner || (data.partners.find((p) => p.status === "live") ?? data.partners[0])?.id || "";

  const fetchReport = useCallback(
    async (a: string, b: string) => {
      const { data: r, error } = await db.rpc("admin_partner_report", {
        p_partner: selected,
        p_from: a,
        p_to: b,
        p_campaign: campaign || null,
        p_placement: placement || null,
        p_window_days: windowDays,
      });
      if (error) throw new Error(error.message);
      return r as PartnerReport;
    },
    [selected, campaign, placement, windowDays],
  );

  useEffect(() => {
    if (!selected || !from || !to || to < from) return;
    let live = true;
    setLoading(true);
    setReport(null);
    const prev = previousPeriod(from, to);
    Promise.all([fetchReport(from, to), fetchReport(prev.from, prev.to)])
      .then(([a, b]) => live && (setReport(a), setBefore(b)))
      .catch((e: Error) => live && toast.error(e.message))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [selected, from, to, fetchReport, data.revenue]);

  async function exportReport(kind: "csv" | "pdf", r: PartnerReport) {
    const file = `puntr-${data.partners.find((p) => p.id === r.partner.id)?.slug ?? "partner"}-${r.from}-to-${r.to}.${kind}`;
    if (kind === "csv") download(file, `\uFEFF${reportCsv(r)}`, "text/csv;charset=utf-8");
    else download(file, (await reportPdf(r)) as BlobPart, "application/pdf");
    await db.rpc("log_partner_action", {
      p_action: `report_export:${kind}`,
      p_partner: r.partner.id,
      p_detail: { from: r.from, to: r.to },
    });
  }

  async function monthly(partnerId: string, month: string, kind: "csv" | "pdf") {
    const range = monthRange(month);
    const { data: r, error } = await db.rpc("admin_partner_report", {
      p_partner: partnerId,
      p_from: range.from,
      p_to: range.to,
      p_campaign: null,
      p_placement: null,
      p_window_days: 30,
    });
    if (error) return void toast.error(error.message);
    await exportReport(kind, r as PartnerReport);
  }

  async function importFile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const parsed = parseConversions(String(f.get("csv") ?? ""));
    if (parsed.errors.length) return void toast.error(parsed.errors.slice(0, 3).join(" "));
    const source = String(f.get("source") ?? "").trim();
    // One insert, so a duplicate line rejects the whole file.
    if (
      await run(
        db.from("partner_conversions").insert(
          parsed.rows.map((r) => ({
            ...r,
            partner_id: selected,
            campaign_id: campaign || null,
            source_reference: source,
          })),
        ),
        `${parsed.rows.length} operator-confirmed row(s) imported`,
      )
    )
      form.reset();
  }

  const campaigns = data.campaigns.filter((c) => c.partner_id === selected);
  const placements = [
    ...new Set([
      ...(report?.by_placement.map((p) => p.placement) ?? []),
      ...data.placements.filter((p) => p.partner_id === selected).map((p) => p.placement),
      ...(placement ? [placement] : []),
    ]),
  ].sort();
  const name = (id: string) => data.partners.find((p) => p.id === id)?.name ?? "Unknown";

  return (
    <div className="space-y-4">
      <section className={panel}>
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <Field label="Operator">
            <select
              value={selected}
              onChange={(e) => {
                setPartner(e.target.value);
                setCampaign("");
                setPlacement("");
              }}
              className={field}
            >
              {data.partners.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="From">
            <Input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
          </Field>
          <Field label="To">
            <Input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
          </Field>
          <Field label="Campaign">
            <select
              value={campaign}
              onChange={(e) => setCampaign(e.target.value)}
              className={field}
            >
              <option value="">All</option>
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Placement">
            <select
              value={placement}
              onChange={(e) => setPlacement(e.target.value)}
              className={field}
            >
              <option value="">All</option>
              {placements.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </Field>
          <Field label="Attribution window">
            <select
              value={windowDays}
              onChange={(e) => setWindowDays(Number(e.target.value))}
              className={field}
            >
              {[1, 7, 14, 30, 60, 90].map((d) => (
                <option key={d} value={d}>
                  {d} days
                </option>
              ))}
            </select>
          </Field>
        </div>
        <p className="mt-2 text-[11px] text-muted-foreground">
          {REPORT_NOTE} Counting of unique browsers and directory impressions started on 4 December
          2026. The placement filter does not apply to link visitors, registrations or
          operator-confirmed rows.
        </p>
      </section>
      {loading && <p className="text-sm text-muted-foreground">Loading report…</p>}
      {report && !loading && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              Clicks: {before ? change(report.totals.clicks, before.totals.clicks) : "…"} ·
              Impressions:{" "}
              {before ? change(report.totals.impressions, before.totals.impressions) : "…"}
            </p>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => void exportReport("csv", report)}>
                Export CSV
              </Button>
              <Button size="sm" onClick={() => void exportReport("pdf", report)}>
                Export PDF
              </Button>
            </div>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            {reportSections(report).map((s) => (
              <section key={s.title} className={panel}>
                <h3 className="text-sm font-semibold">{s.title}</h3>
                <div className="mt-2 max-h-72 overflow-auto">
                  <table className="w-full text-left text-xs">
                    <tbody>
                      {s.rows.map((row, i) => (
                        <tr
                          key={i}
                          className={`border-b border-border ${i === 0 && row.length > 1 ? "font-bold" : ""}`}
                        >
                          {row.map((c, j) => (
                            <td key={j} className="p-1.5 tabular-nums">
                              {c}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {s.rows.length === 1 && s.rows[0]!.length > 1 && (
                    <p className="p-1.5 text-xs text-muted-foreground">No events in this period.</p>
                  )}
                </div>
              </section>
            ))}
          </div>
        </>
      )}
      <section className={panel}>
        <h3 className="font-semibold">Monthly operator reports</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Drafts are created on the 1st for live operators. Nothing is emailed: download, review and
          send it yourself, then mark it sent.
        </p>
        <ul className="mt-2 divide-y divide-border text-sm">
          {data.reports.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span>
                {name(r.partner_id)} · {r.month.slice(0, 7)} · {r.status}
              </span>
              <span className="flex gap-1.5">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void monthly(r.partner_id, r.month, "pdf")}
                >
                  PDF
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void monthly(r.partner_id, r.month, "csv")}
                >
                  CSV
                </Button>
                {r.status === "draft" && (
                  <Button
                    size="sm"
                    onClick={() =>
                      void run(
                        db
                          .from("partner_reports")
                          .update({ status: "sent", sent_at: new Date().toISOString() })
                          .eq("id", r.id),
                        "Marked sent",
                      )
                    }
                  >
                    Mark sent
                  </Button>
                )}
              </span>
            </li>
          ))}
          {!data.reports.length && (
            <li className="py-2 text-muted-foreground">
              The first drafts are due on 1 January 2027.
            </li>
          )}
        </ul>
      </section>
      <details className={panel}>
        <summary className="cursor-pointer font-semibold">
          Import operator-confirmed conversions for {selected ? name(selected) : "an operator"}
        </summary>
        <p className="mt-1 text-xs text-muted-foreground">
          Aggregated counts only. Never paste player names, emails or account numbers. Header:
          period_start,period_end,sub_id,registrations,qualified,revenue_share_zar
        </p>
        <form onSubmit={(e) => void importFile(e)} className="mt-3 space-y-3">
          <Field label="Operator's file or statement reference">
            <Input name="source" required minLength={3} maxLength={200} />
          </Field>
          <Field label="CSV contents">
            <Textarea name="csv" required rows={5} className="font-mono text-xs" />
          </Field>
          <Button type="submit" disabled={!selected}>
            Import for this operator{campaign ? " and campaign" : ""}
          </Button>
        </form>
      </details>
    </div>
  );
}
