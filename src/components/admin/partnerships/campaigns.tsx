import { useState } from "react";
import type { FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge, db, Field, field, label, panel, rand, type PartnerData } from "./shared";

const PLACEMENTS = [
  "homepage",
  "fixtures",
  "match-detail",
  "bookmakers-list",
  "directory-listing",
  "bookmaker-profile",
  "profile-view",
  "interstitial",
  "newsroom-feed",
  "teams-grid",
];
const STATUSES = ["draft", "scheduled", "active", "paused", "completed", "archived"];

export function Campaigns({ store }: { store: PartnerData }) {
  const { data, run } = store;
  const [operator, setOperator] = useState("all");
  const name = (id: string | null) => data.partners.find((p) => p.id === id)?.name ?? "Unknown";
  const rows = data.campaigns.filter((c) => operator === "all" || c.partner_id === operator);
  const partnerOptions = data.partners.map((p) => (
    <option key={p.id} value={p.id}>
      {p.name}
    </option>
  ));

  const submit =
    (build: (f: (k: string) => string) => Parameters<PartnerData["run"]>) =>
    async (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const form = e.currentTarget;
      const fd = new FormData(form);
      const [action, message] = build((k) => String(fd.get(k) ?? "").trim());
      if (await run(action, message)) form.reset();
    };

  const createCampaign = submit((v) => [
    db.from("marketing_campaigns").insert({
      name: v("name"),
      partner_id: v("partner"),
      code: v("code").toLowerCase() || null,
      objective: v("objective"),
      channel: "website",
      campaign_type: "partner",
      status: "draft",
      budget_amount: v("budget") ? Number(v("budget")) : 0,
      budget_currency: "ZAR",
      commercial_value_zar: v("value") ? Number(v("value")) : null,
      value_status: v("value_status"),
      starts_at: v("starts") ? `${v("starts")}T00:00:00+02:00` : null,
      ends_at: v("ends") ? `${v("ends")}T23:59:59+02:00` : null,
      renewal_reminder_date: v("reminder") || null,
      notes: "",
    }),
    "Campaign created as a draft",
  ]);
  const bookPlacement = submit((v) => {
    const campaign = data.campaigns.find((c) => c.id === v("campaign"));
    return [
      db.from("partner_placements").insert({
        campaign_id: campaign?.id,
        partner_id: campaign?.partner_id,
        placement: v("placement"),
        starts_on: v("starts"),
        ends_on: v("ends"),
      }),
      "Placement booked",
    ];
  });
  const addRevenue = submit((v) => [
    db.from("partnership_revenue").insert({
      partner_id: v("partner"),
      campaign_id:
        data.campaigns.find((c) => c.id === v("campaign") && c.partner_id === v("partner"))?.id ??
        null,
      stream: v("stream"),
      amount_zar: Number(v("amount")),
      revenue_month: `${v("month")}-01`,
      status: v("status"),
      reference: v("reference"),
    }),
    "Revenue record saved",
  ]);
  const campaignOptions = data.campaigns.map((c) => (
    <option key={c.id} value={c.id}>
      {name(c.partner_id)}: {c.name}
    </option>
  ));

  return (
    <div className="space-y-4">
      <details className={panel}>
        <summary className="cursor-pointer font-semibold">New operator campaign</summary>
        <form
          onSubmit={(e) => void createCampaign(e)}
          className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
        >
          <Field label="Operator">
            <select name="partner" required className={field}>
              {partnerOptions}
            </select>
          </Field>
          <Field label="Campaign name">
            <Input name="name" required />
          </Field>
          <Field label="Tracking code (utm_campaign)">
            <Input name="code" pattern="[A-Za-z0-9_.\-]{3,64}" placeholder="operator_summer_2027" />
          </Field>
          <Field label="Budget (R)">
            <Input name="budget" type="number" min="0" step="0.01" />
          </Field>
          <Field label="Commercial value (R)">
            <Input name="value" type="number" min="0" step="0.01" />
          </Field>
          <Field label="Value status">
            <select name="value_status" className={field}>
              <option value="proposed">Proposed</option>
              <option value="agreed">Agreed in writing</option>
            </select>
          </Field>
          <Field label="Start">
            <Input name="starts" type="date" />
          </Field>
          <Field label="End">
            <Input name="ends" type="date" />
          </Field>
          <Field label="Renewal reminder">
            <Input name="reminder" type="date" />
          </Field>
          <Field label="Objective" className="sm:col-span-2 lg:col-span-3">
            <Textarea name="objective" required rows={2} />
          </Field>
          <div>
            <Button type="submit">Create campaign</Button>
          </div>
        </form>
      </details>
      <section className={panel}>
        <select
          aria-label="Operator"
          value={operator}
          onChange={(e) => setOperator(e.target.value)}
          className={`${field} sm:max-w-xs`}
        >
          <option value="all">Every operator</option>
          {partnerOptions}
        </select>
        <ul className="mt-3 divide-y divide-border">
          {rows.map((c) => {
            const bookings = data.placements.filter((p) => p.campaign_id === c.id);
            return (
              <li key={c.id} className="py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{c.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {name(c.partner_id)} · {c.starts_at?.slice(0, 10) ?? "no start"} to{" "}
                      {c.ends_at?.slice(0, 10) ?? "no end"} · {c.objective}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {c.commercial_value_zar != null && (
                      <Badge tone={c.value_status === "agreed" ? "good" : "muted"}>
                        {rand(c.commercial_value_zar)} {c.value_status}
                      </Badge>
                    )}
                    <select
                      aria-label={`Status of ${c.name}`}
                      value={c.status}
                      onChange={(e) =>
                        void run(
                          db
                            .from("marketing_campaigns")
                            .update({ status: e.target.value })
                            .eq("id", c.id),
                          "Status updated",
                        )
                      }
                      className="h-8 border border-input bg-background px-2 text-xs"
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {label(s)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                {c.code && (
                  <p className="mt-1 break-all font-mono text-[11px] text-muted-foreground">
                    https://puntr.co.za/?utm_source=
                    {data.partners.find((p) => p.id === c.partner_id)?.slug}
                    &utm_medium=partner&utm_campaign={c.code}
                  </p>
                )}
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {bookings.map((b) => (
                    <span
                      key={b.id}
                      className="inline-flex items-center gap-1 border border-border px-1.5 py-0.5 text-[11px]"
                    >
                      {b.placement}: {b.starts_on} to {b.ends_on}
                      <button
                        type="button"
                        aria-label={`Remove ${b.placement} booking`}
                        onClick={() =>
                          void run(
                            db.from("partner_placements").delete().eq("id", b.id),
                            "Booking removed",
                          )
                        }
                        className="font-bold"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                  {!bookings.length && (
                    <span className="text-[11px] text-muted-foreground">No placements booked.</span>
                  )}
                </div>
              </li>
            );
          })}
          {!rows.length && (
            <li className="py-3 text-sm text-muted-foreground">No operator campaigns yet.</li>
          )}
        </ul>
      </section>
      <details className={panel}>
        <summary className="cursor-pointer font-semibold">Book a placement</summary>
        <p className="mt-1 text-xs text-muted-foreground">
          While a booking runs, that operator's events in the placement are attributed to the
          campaign. Booking does not create or change any advertising unit.
        </p>
        <form onSubmit={(e) => void bookPlacement(e)} className="mt-3 grid gap-3 sm:grid-cols-4">
          <Field label="Campaign">
            <select name="campaign" required className={field}>
              {campaignOptions}
            </select>
          </Field>
          <Field label="Placement">
            <select name="placement" className={field}>
              {PLACEMENTS.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </Field>
          <Field label="From">
            <Input name="starts" type="date" required />
          </Field>
          <Field label="To">
            <Input name="ends" type="date" required />
          </Field>
          <div>
            <Button type="submit">Book</Button>
          </div>
        </form>
      </details>
      <details className={panel}>
        <summary className="cursor-pointer font-semibold">
          Verified revenue records ({data.revenue.length})
        </summary>
        <p className="mt-1 text-xs text-muted-foreground">
          Only record what an invoice, receipt or operator statement supports. Only “received”
          counts as revenue.
        </p>
        <form onSubmit={(e) => void addRevenue(e)} className="mt-3 grid gap-3 sm:grid-cols-4">
          <Field label="Operator">
            <select name="partner" required className={field}>
              {partnerOptions}
            </select>
          </Field>
          <Field label="Campaign">
            <select name="campaign" className={field}>
              <option value="">None</option>
              {campaignOptions}
            </select>
          </Field>
          <Field label="Stream">
            <select name="stream" className={field}>
              <option value="partnership">Partnership</option>
              <option value="campaign">Campaign</option>
              <option value="affiliate">Affiliate</option>
            </select>
          </Field>
          <Field label="Amount (R)">
            <Input name="amount" type="number" min="0.01" step="0.01" required />
          </Field>
          <Field label="Month">
            <Input name="month" type="month" required />
          </Field>
          <Field label="Status">
            <select name="status" className={field}>
              <option value="invoiced">Invoiced</option>
              <option value="received">Received</option>
            </select>
          </Field>
          <Field label="Invoice or receipt reference">
            <Input name="reference" required minLength={3} />
          </Field>
          <div className="self-end">
            <Button type="submit">Record</Button>
          </div>
        </form>
        <ul className="mt-3 divide-y divide-border text-xs">
          {data.revenue.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span>
                {name(r.partner_id)} · {label(r.stream)} · {r.revenue_month.slice(0, 7)} ·{" "}
                {r.reference}
              </span>
              <span className="flex items-center gap-2">
                <span className="font-semibold tabular-nums">{rand(r.amount_zar)}</span>
                <select
                  aria-label={`Status of ${r.reference}`}
                  value={r.status}
                  onChange={(e) =>
                    void run(
                      db
                        .from("partnership_revenue")
                        .update({ status: e.target.value })
                        .eq("id", r.id),
                      "Record updated",
                    )
                  }
                  className="h-7 border border-input bg-background px-1"
                >
                  <option value="invoiced">Invoiced</option>
                  <option value="received">Received</option>
                  <option value="reversed">Reversed</option>
                </select>
              </span>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
