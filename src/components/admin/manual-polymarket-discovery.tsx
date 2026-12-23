import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  adminPolymarketDiscoveryPreview,
  adminPolymarketDiscoveryRun,
} from "@/lib/admin-polymarket-discovery.functions";

const choices = [
  "Premier League",
  "Bundesliga",
  "UEFA Champions League",
  "Saudi Pro League",
  "La Liga",
] as const;
type Competition = (typeof choices)[number];
type Preview = {
  from: string;
  to: string;
  eventsScanned: number;
  fixtures: Array<{
    id: string;
    competition: string;
    home: string;
    away: string;
    kickoffAt: string;
    eventFound: boolean;
    marketFound: boolean;
    coverageStatus: string;
    markets: number;
  }>;
  totals: {
    fixtures: number;
    events: number;
    markets: number;
    eventsWithoutMarkets: number;
    withoutMarkets: number;
  };
};
type Report = {
  status: string;
  fixtures: number;
  eventsScanned: number;
  events: number;
  markets: number;
  outcomes: number;
  observations: number;
  rejected: number;
  requests: number;
  eventsWithoutMarkets: number;
  withoutMarkets: number;
  errors: string[];
};
export function ManualPolymarketDiscovery() {
  const [selected, setSelected] = useState<Competition[]>([...choices]);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [busy, setBusy] = useState<"preview" | "run" | null>(null);
  const toggle = (name: Competition) => {
    setPreview(null);
    setReport(null);
    setSelected((old) => (old.includes(name) ? old.filter((x) => x !== name) : [...old, name]));
  };
  async function loadPreview() {
    setBusy("preview");
    setReport(null);
    try {
      const result = await adminPolymarketDiscoveryPreview({ data: { competitions: selected } });
      setPreview(result as Preview);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not preview Polymarket fixtures.");
    } finally {
      setBusy(null);
    }
  }
  async function run() {
    if (!preview) return;
    setBusy("run");
    try {
      const result = await adminPolymarketDiscoveryRun({ data: { competitions: selected } });
      setReport(result as Report);
      if ((result as Report).errors.length)
        toast.warning("Discovery completed with some errors; review the run report.");
      else toast.success("Manual Polymarket discovery completed.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Manual discovery failed.");
    } finally {
      setBusy(null);
    }
  }
  return (
    <section className="card-surface space-y-4 p-5">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
          PFIE / Polymarket
        </p>
        <h2 className="mt-1 font-display text-xl font-bold">Manual market discovery</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Fetch upcoming fixtures, discover matching Polymarket 1X2 markets and refresh their
          orderbooks. Fixed 14-day window. Admin-only; existing automated schedules remain
          unchanged.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {choices.map((name) => (
          <label
            key={name}
            className="flex cursor-pointer items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm"
          >
            <input
              type="checkbox"
              checked={selected.includes(name)}
              onChange={() => toggle(name)}
            />
            {name}
          </label>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button disabled={!selected.length || busy !== null} onClick={() => void loadPreview()}>
          {busy === "preview" ? "Loading preview…" : "Preview 14-day fixtures"}
        </Button>
        <Button
          variant="outline"
          disabled={!preview || !selected.length || busy !== null}
          onClick={() => void run()}
        >
          {busy === "run" ? "Discovering & syncing…" : "Run discovery + orderbook sync"}
        </Button>
      </div>
      {preview && (
        <div className="space-y-3 rounded-xl border border-border p-3">
          <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <div>
              <p className="text-xs text-muted-foreground">Fixtures</p>
              <p className="font-display text-xl font-bold">{preview.totals.fixtures}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Events matched</p>
              <p className="font-display text-xl font-bold">{preview.totals.events}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">1X2 markets</p>
              <p className="font-display text-xl font-bold">{preview.totals.markets}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">No 1X2 market</p>
              <p className="font-display text-xl font-bold">{preview.totals.withoutMarkets}</p>
            </div>
          </div>
          <div className="max-h-72 overflow-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-background text-muted-foreground">
                <tr>
                  <th className="py-2">Fixture</th>
                  <th>Competition</th>
                  <th>Kickoff</th>
                  <th>Coverage</th>
                  <th>Markets</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {preview.fixtures.map((f) => (
                  <tr key={f.id}>
                    <td className="py-2">
                      {f.home} – {f.away}
                    </td>
                    <td>{f.competition}</td>
                    <td>{new Date(f.kickoffAt).toLocaleString()}</td>
                    <td>
                      {f.coverageStatus === "matched"
                        ? "Matched"
                        : f.coverageStatus === "event_without_supported_1x2"
                          ? "Event; no 1X2"
                          : "No Gamma event"}
                    </td>
                    <td>{f.markets || "None"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted-foreground">
            Scanned {preview.eventsScanned} root-level Gamma events. “No Gamma event” means no
            matching active event was found in the selected series/feed and 14-day window; it does
            not prove that a market will never be listed. Fixtures without a supported 1X2 market
            are reported, not fabricated.
          </p>
        </div>
      )}
      {report && (
        <div role="status" className="space-y-2 rounded-xl border border-border p-3 text-sm">
          <p className="font-semibold">Run report · {report.status}</p>
          <p>
            {report.events} matched events from {report.eventsScanned} scanned · {report.markets}{" "}
            markets · {report.outcomes} outcomes · {report.observations} orderbook observations
          </p>
          <p className="text-xs text-muted-foreground">
            {report.fixtures} fixtures · {report.withoutMarkets} without supported 1X2 markets ·{" "}
            {report.eventsWithoutMarkets} events without 1X2 · {report.rejected} rejected ·{" "}
            {report.requests} CLOB requests
          </p>
          {report.errors.length > 0 && (
            <ul className="list-disc pl-5 text-xs text-destructive">
              {report.errors.map((e, i) => (
                <li key={i}>{e}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
