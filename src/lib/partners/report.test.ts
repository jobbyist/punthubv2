import { describe, expect, it } from "vitest";

import { nextJourney } from "./attribution";
import { reportPdf } from "./pdf";
import {
  ctr,
  dueItems,
  maskCount,
  monthRange,
  parseConversions,
  pipelineCounts,
  previousPeriod,
  reportCsv,
  revenueFor,
  type PartnerReport,
  type Revenue,
} from "./report";

const report: PartnerReport = {
  partner: { id: "a", name: "ZZ Test ✓" },
  from: "2026-12-01",
  to: "2026-12-31",
  window_days: 30,
  generated_at: "2027-01-01T00:00:00Z",
  totals: { impressions: 200, clicks: 5, dismissals: 1, unique_clickers: 4 },
  by_placement: [{ placement: "homepage", impressions: 200, clicks: 5, unique_clickers: 4 }],
  by_campaign: [{ campaign: "=cmd", impressions: 200, clicks: 5, unique_clickers: 4 }],
  by_day: Array.from({ length: 80 }, (_, i) => ({ day: `d${i}`, impressions: 1, clicks: 0 })),
  link_visitors: 7,
  registrations_first_touch: 2,
  registrations_last_touch: 6,
  confirmed: [],
};

describe("partner reporting", () => {
  it("computes rates without inventing them", () => {
    expect(ctr(5, 200)).toBe("2.50%");
    expect(ctr(3, 0)).toBe("n/a");
    expect(maskCount(2)).toBe("fewer than 5");
    expect(maskCount(0)).toBe("0");
  });
  it("handles periods", () => {
    expect(previousPeriod("2026-12-01", "2026-12-31")).toEqual({
      from: "2026-10-31",
      to: "2026-11-30",
    });
    expect(monthRange("2027-02-01")).toEqual({ from: "2027-02-01", to: "2027-02-28" });
  });
  it("exports CSV with masked counts and neutralised formulas", () => {
    const csv = reportCsv(report);
    expect(csv).toContain("fewer than 5");
    expect(csv).toContain("'=cmd");
    expect(csv).toContain("not a bookmaker registration");
  });
  it("builds a multi-page PDF, including characters the font cannot encode", async () => {
    const bytes = await reportPdf(report);
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe("%PDF-");
  });
  it("accepts a clean operator file and rejects bad or personal data", () => {
    const head = "period_start,period_end,sub_id,registrations,qualified,revenue_share_zar\n";
    expect(parseConversions(`${head}2026-12-01,2026-12-31,xmas,3,1,250.00`).rows).toHaveLength(1);
    expect(parseConversions(`${head}2026-12-01,2026-12-31,a@b.co,3,1,0`).rows).toHaveLength(0);
    expect(parseConversions(`${head}2026-12-31,2026-12-01,x,3,1,0`).errors).toHaveLength(1);
    expect(
      parseConversions(`${head}2026-12-01,2026-12-31,x,3,1,0\n2026-12-01,2026-12-31,x,3,1,0`)
        .errors,
    ).toHaveLength(1);
  });
});

describe("partnership dashboard", () => {
  it("counts pipeline stages and only received money", () => {
    expect(
      pipelineCounts([
        { stage: "information_requested" },
        { stage: "proposal_sent" },
        { stage: "renewal_due" },
        { stage: "declined_inactive" },
      ]),
    ).toEqual({ prospects: 2, active: 1, pendingProposals: 1 });
    const row = (status: Revenue["status"], amount: number): Revenue => ({
      id: status,
      partner_id: "a",
      campaign_id: null,
      stream: "campaign",
      amount_zar: amount,
      revenue_month: "2026-12-01",
      status,
      reference: "r",
    });
    expect(
      revenueFor([row("received", 100), row("invoiced", 900), row("reversed", 5)], "2026-12"),
    ).toEqual({ partnership: 0, campaign: 100, affiliate: 0, invoicedUnpaid: 900 });
  });
  it("lists overdue and upcoming dates", () => {
    const out = dueItems(
      [
        { label: "a", kind: "k", date: "2027-06-01" },
        { label: "b", kind: "k", date: "2026-12-01" },
        { label: "c", kind: "k", date: null },
      ],
      "2026-12-04",
    );
    expect(out).toEqual([{ label: "b", kind: "k", date: "2026-12-01", overdue: true }]);
  });
});

describe("registration attribution", () => {
  it("keeps the first touch, updates the last and expires old touches", () => {
    const t0 = new Date("2026-12-01T00:00:00Z");
    const a = nextJourney(null, { utm_campaign: "a" }, t0);
    const b = nextJourney(a, { utm_campaign: "b" }, new Date("2026-12-05T00:00:00Z"));
    expect([b?.first.campaign, b?.last.campaign]).toEqual(["a", "b"]);
    expect(nextJourney(b, {}, new Date("2027-06-01T00:00:00Z"))).toBeNull();
    expect(nextJourney(null, { utm_source: "x" }, t0)).toBeNull();
  });
});
