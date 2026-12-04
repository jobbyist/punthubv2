/** Shape returned by the partner_portal database function. Aggregates only, one operator per account. */
export type Portal =
  | { state: "not_linked" | "mfa_required" | "not_entitled" }
  | {
      state: "ok";
      partner: string;
      tier: "sponsored" | "strategic_data";
      from: string;
      to: string;
      contract_end: string | null;
      campaigns: { name: string; status: string }[];
      totals?: { impressions: number; clicks: number; unique_clickers: number };
      daily?: { day: string; impressions: number; clicks: number }[];
      registrations?: string;
      confirmed?: { registrations: number | null; periods: number };
      reports?: string[];
      standings?: {
        competition: string;
        position: number;
        team: string;
        played: number;
        points: number;
      }[];
    };

export function portalCsv(rows: { day: string; impressions: number; clicks: number }[]): string {
  return [
    "day,impressions,clicks",
    ...rows.map((r) => `${r.day},${r.impressions},${r.clicks}`),
  ].join("\n");
}
