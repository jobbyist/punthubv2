/** Pure rules for partner reporting and the partnership dashboard. No I/O, so they are unit tested. */

export type Totals = {
  impressions: number;
  clicks: number;
  dismissals: number;
  unique_clickers: number;
};
export type Confirmed = {
  period_start: string;
  period_end: string;
  sub_id: string;
  registrations: number;
  qualified: number;
  revenue_share_zar: number;
  source: string;
};
export type PartnerReport = {
  partner: { id: string; name: string };
  from: string;
  to: string;
  window_days: number;
  generated_at: string;
  totals: Totals;
  by_placement: {
    placement: string;
    impressions: number;
    clicks: number;
    unique_clickers: number;
  }[];
  by_campaign: { campaign: string; impressions: number; clicks: number; unique_clickers: number }[];
  by_day: { day: string; impressions: number; clicks: number }[];
  link_visitors: number;
  registrations_first_touch: number;
  registrations_last_touch: number;
  confirmed: Confirmed[];
};

export function ctr(clicks: number, impressions: number): string {
  return impressions > 0 ? `${((clicks / impressions) * 100).toFixed(2)}%` : "n/a";
}

/** Small registration counts are masked so no individual can be singled out. */
export function maskCount(n: number): string {
  return n > 0 && n < 5 ? "fewer than 5" : String(n);
}

export function change(now: number, before: number): string {
  if (before === 0) return "no earlier figure";
  const pct = ((now - before) / before) * 100;
  return `${pct >= 0 ? "+" : ""}${pct.toFixed(0)}% on previous period`;
}

const day = (d: Date) => d.toISOString().slice(0, 10);
export function johannesburgToday(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Johannesburg" }).format(now);
}
export function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return day(d);
}
export function previousPeriod(from: string, to: string) {
  const length = Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1;
  return { from: addDays(from, -length), to: addDays(from, -1) };
}
export function monthRange(month: string) {
  const [y, m] = month.split("-").map(Number) as [number, number];
  return { from: `${month.slice(0, 7)}-01`, to: day(new Date(Date.UTC(y, m, 0))) };
}

function cell(v: string | number): string {
  let s = String(v);
  // Stop spreadsheet formulas coming from operator-supplied text.
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** One report as sections of rows; CSV and PDF are built from the same figures. */
export function reportSections(r: PartnerReport): { title: string; rows: (string | number)[][] }[] {
  const t = r.totals;
  return [
    {
      title: "Summary (Puntr-measured, consenting browsers only)",
      rows: [
        ["Measure", "Value"],
        ["Ad impressions", t.impressions],
        ["Outbound clicks", t.clicks],
        ["Click-through rate", ctr(t.clicks, t.impressions)],
        ["Unique daily clicking browsers", t.unique_clickers],
        ["Dismissed full-screen ads", t.dismissals],
        ["Campaign link visitors (Analytics consent)", r.link_visitors],
        [
          `Puntr registrations, first touch (${r.window_days} days)`,
          maskCount(r.registrations_first_touch),
        ],
        [
          `Puntr registrations, last touch (${r.window_days} days)`,
          maskCount(r.registrations_last_touch),
        ],
      ],
    },
    {
      title: "By placement",
      rows: [
        ["Placement", "Impressions", "Clicks", "CTR", "Unique daily clickers"],
        ...r.by_placement.map((p) => [
          p.placement,
          p.impressions,
          p.clicks,
          ctr(p.clicks, p.impressions),
          p.unique_clickers,
        ]),
      ],
    },
    {
      title: "By campaign",
      rows: [
        ["Campaign", "Impressions", "Clicks", "CTR", "Unique daily clickers"],
        ...r.by_campaign.map((p) => [
          p.campaign,
          p.impressions,
          p.clicks,
          ctr(p.clicks, p.impressions),
          p.unique_clickers,
        ]),
      ],
    },
    {
      title: "By day",
      rows: [
        ["Day", "Impressions", "Clicks"],
        ...r.by_day.map((d) => [d.day, d.impressions, d.clicks]),
      ],
    },
    {
      title: "Operator-confirmed (supplied by the operator, not measured by Puntr)",
      rows: r.confirmed.length
        ? [
            [
              "From",
              "To",
              "Sub-ID",
              "Registrations",
              "Qualified",
              "Revenue share (R)",
              "Source file",
            ],
            ...r.confirmed.map((c) => [
              c.period_start,
              c.period_end,
              c.sub_id,
              c.registrations,
              c.qualified,
              c.revenue_share_zar,
              c.source,
            ]),
          ]
        : [["No operator-confirmed figures for this period"]],
    },
  ];
}

export const REPORT_NOTE =
  "An outbound click is not a bookmaker registration. Registrations, deposits and revenue at the operator are shown only where the operator supplied them. Times are Africa/Johannesburg.";

export function reportCsv(r: PartnerReport): string {
  const rows: (string | number)[][] = [
    ["Puntr partner report", r.partner.name],
    ["Period", r.from, r.to],
    ["Note", REPORT_NOTE],
  ];
  for (const s of reportSections(r)) rows.push([], [s.title], ...s.rows);
  return rows.map((row) => row.map(cell).join(",")).join("\r\n");
}

export type ConversionRow = Omit<Confirmed, "source">;
const HEADER = [
  "period_start",
  "period_end",
  "sub_id",
  "registrations",
  "qualified",
  "revenue_share_zar",
];
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Strict parser for an operator conversion file. Any bad line rejects the whole file. */
export function parseConversions(text: string): { rows: ConversionRow[]; errors: string[] } {
  const lines = text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .filter((l) => l.trim());
  if ((lines[0] ?? "").trim().toLowerCase() !== HEADER.join(","))
    return { rows: [], errors: [`First line must be: ${HEADER.join(",")}`] };
  const rows: ConversionRow[] = [];
  const errors: string[] = [];
  const seen = new Set<string>();
  lines.slice(1).forEach((line, i) => {
    const c = line.split(",").map((x) => x.trim());
    const [from = "", to = "", sub = "", reg = "", qual = "", rev = ""] = c;
    const bad = (m: string) => errors.push(`Line ${i + 2}: ${m}`);
    if (c.length !== 6) return bad("needs 6 columns");
    if (
      !DATE.test(from) ||
      !DATE.test(to) ||
      Number.isNaN(Date.parse(from)) ||
      Number.isNaN(Date.parse(to)) ||
      to < from
    )
      return bad("invalid dates");
    if (!/^\d+$/.test(reg) || !/^\d+$/.test(qual)) return bad("counts must be whole numbers");
    if (!/^-?\d+(\.\d{1,2})?$/.test(rev)) return bad("invalid amount");
    if (sub.length > 80 || /[@\s]/.test(sub))
      return bad("sub-ID must be a campaign code, not personal information");
    const key = `${from}|${to}|${sub}`;
    if (seen.has(key)) return bad("repeats an earlier line");
    seen.add(key);
    rows.push({
      period_start: from,
      period_end: to,
      sub_id: sub,
      registrations: Number(reg),
      qualified: Number(qual),
      revenue_share_zar: Number(rev),
    });
    return undefined;
  });
  if (!rows.length && !errors.length) errors.push("The file has no data lines");
  return { rows: errors.length ? [] : rows, errors };
}

export const STAGES = [
  ["prospect", "Prospect"],
  ["initial_contact", "Initial contact"],
  ["interested", "Interested"],
  ["information_requested", "Information requested"],
  ["proposal_sent", "Proposal sent"],
  ["negotiation", "Negotiation"],
  ["agreement_pending", "Agreement pending"],
  ["active_partner", "Active partner"],
  ["renewal_due", "Renewal due"],
  ["declined_inactive", "Declined / inactive"],
] as const;
export type Stage = (typeof STAGES)[number][0];

export type Profile = {
  partner_id: string;
  stage: Stage;
  tier: string;
  portal_analytics?: boolean;
  portal_reports?: boolean;
  portal_intelligence?: boolean;
  licence_progress: string;
  agreement_status: string;
  contact_position: string;
  objectives: string[];
  interests: string[];
  contract_start: string | null;
  contract_end: string | null;
  next_action: string;
  follow_up_date: string | null;
  account_manager: string | null;
  proposed_value_zar: number | null;
};
export type Revenue = {
  id: string;
  partner_id: string;
  campaign_id: string | null;
  stream: "partnership" | "campaign" | "affiliate";
  amount_zar: number;
  revenue_month: string;
  status: "invoiced" | "received" | "reversed";
  reference: string;
};

export function pipelineCounts(profiles: Pick<Profile, "stage">[]) {
  const in_ = (...s: Stage[]) => profiles.filter((p) => s.includes(p.stage)).length;
  return {
    prospects: in_(
      "prospect",
      "initial_contact",
      "interested",
      "information_requested",
      "proposal_sent",
      "negotiation",
      "agreement_pending",
    ),
    active: in_("active_partner", "renewal_due"),
    pendingProposals: in_("proposal_sent", "negotiation", "agreement_pending"),
  };
}

/** Realised revenue counts money received only. Invoiced is shown apart; proposals never count. */
export function revenueFor(rows: Revenue[], month: string) {
  const sum = (stream: Revenue["stream"] | null, status: Revenue["status"]) =>
    rows
      .filter(
        (r) =>
          r.revenue_month.slice(0, 7) === month &&
          r.status === status &&
          (!stream || r.stream === stream),
      )
      .reduce((a, r) => a + Number(r.amount_zar), 0);
  return {
    partnership: sum("partnership", "received"),
    campaign: sum("campaign", "received"),
    affiliate: sum("affiliate", "received"),
    invoicedUnpaid: sum(null, "invoiced"),
  };
}

/** Dated items that are overdue or due within the horizon, soonest first. */
export function dueItems(
  items: { label: string; kind: string; date: string | null }[],
  today: string,
  horizonDays = 60,
) {
  const limit = addDays(today, horizonDays);
  return items
    .filter(
      (i): i is { label: string; kind: string; date: string } =>
        Boolean(i.date) && (i.date as string) <= limit,
    )
    .map((i) => ({ ...i, overdue: i.date < today }))
    .sort((a, b) => a.date.localeCompare(b.date));
}
