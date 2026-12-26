import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useAsync } from "@/hooks/use-async";
import { formatDateTime } from "@/lib/format";
import { MARKET_FEATURES, marketRpc, type MarketFeature } from "@/lib/market/api";
import { cn } from "@/lib/utils";

type State = "off" | "admins" | "on";
interface Overview {
  states: Record<MarketFeature, State>;
  pro_required: boolean;
  sponsor: string;
  since: string | null;
  matches: number;
  last_point: string | null;
  alerts_on: number;
  alerts_7d: number;
  calls_30d: number;
  weeks: number;
}

const COPY: Record<MarketFeature, { name: string; to: string; about: string }> = {
  market_moves: {
    name: "Market Moves",
    to: "/market-moves",
    about:
      "The page, the Matchday Hub card, the line on match pages and move alerts. Prices are stored either way.",
  },
  beat_market: {
    name: "Beat the market",
    to: "/beat-the-market",
    about:
      "Picks count from the moment this first opens to everyone. Anything counted while only admins had it is cleared.",
  },
  market_week: {
    name: "Puntr v the market",
    to: "/puntr-v-the-market",
    about:
      "The weekly page. Every Tuesday at 09:00 the last week closes and its story waits in the Newsroom as a draft.",
  },
};
const STATES: { value: State; label: string }[] = [
  { value: "off", label: "Off" },
  { value: "admins", label: "Admins only" },
  { value: "on", label: "Everyone" },
];

/** Admin > Market features: the three switches, whether alerts need Pro, and the weekly series' sponsor. */
export function MarketFeaturesAdmin() {
  const [tick, setTick] = useState(0);
  const [busy, setBusy] = useState(false);
  const [sponsor, setSponsor] = useState("");
  const { data, failed } = useAsync(() => marketRpc<Overview>("admin_market_features"), [tick]);
  useEffect(() => setSponsor(data?.sponsor ?? ""), [data?.sponsor]);

  async function run(fn: string, args: Record<string, unknown>, done: string) {
    setBusy(true);
    try {
      await marketRpc(fn, args);
      toast.success(done);
      setTick((n) => n + 1);
    } catch {
      toast.error("That did not work. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (failed)
    return (
      <p role="alert" className="card-surface p-5 text-sm text-destructive">
        Could not load the market features. Confirm your two-factor sign-in and refresh.
      </p>
    );
  if (!data) return <div className="puntr-shimmer h-48 rounded-xl" aria-hidden />;

  const setState = (key: MarketFeature, state: State) => {
    if (state === data.states[key]) return;
    if (state === "on" && !window.confirm(`Open ${COPY[key].name} to EVERY member and visitor?`))
      return;
    void run(
      "admin_set_market_feature",
      { p_feature: key, p_state: state },
      `${COPY[key].name}: ${STATES.find((s) => s.value === state)!.label.toLowerCase()}.`,
    );
  };
  const setPro = (on: boolean) => {
    if (
      on &&
      !window.confirm(
        "Make move alerts and the Beat the market breakdown Pro only? Check first that Polymarket allows paid use of its prices. Free members' alerts stop.",
      )
    )
      return;
    void run(
      "admin_set_market_options",
      { p_pro_required: on, p_sponsor: data.sponsor },
      on ? "Alerts and the breakdown are now Pro only." : "Alerts and the breakdown are free.",
    );
  };
  const saveSponsor = (e: FormEvent) => {
    e.preventDefault();
    void run(
      "admin_set_market_options",
      { p_pro_required: data.pro_required, p_sponsor: sponsor.trim() },
      sponsor.trim() ? "Sponsor saved." : "Sponsor removed.",
    );
  };

  return (
    <div className="space-y-5">
      <section className="card-surface space-y-5 p-5" aria-labelledby="market-features-title">
        <div>
          <h2 id="market-features-title" className="text-xl">
            Market features
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Three features that read the Polymarket prices Puntr already uses for its odds. None of
            them trades, holds a wallet or takes a stake.
          </p>
        </div>
        <ul className="space-y-3">
          {MARKET_FEATURES.map((key) => (
            <li key={key} className="space-y-3 rounded-2xl border border-border p-4">
              <div>
                <a
                  href={COPY[key].to}
                  className="font-semibold text-primary underline underline-offset-4"
                >
                  {COPY[key].name}
                </a>
                <p className="mt-0.5 max-w-2xl text-sm text-muted-foreground">{COPY[key].about}</p>
              </div>
              <div role="group" aria-label={COPY[key].name} className="flex flex-wrap gap-2">
                {STATES.map((s) => {
                  const on = data.states[key] === s.value;
                  return (
                    <Button
                      key={s.value}
                      variant="outline"
                      disabled={busy}
                      aria-pressed={on}
                      onClick={() => setState(key, s.value)}
                      className={cn(on && "border-ink bg-ink text-ink-foreground hover:bg-ink")}
                    >
                      {s.label}
                    </Button>
                  );
                })}
              </div>
            </li>
          ))}
        </ul>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {[
            ["Coming matches with stored prices", String(data.matches)],
            ["Last price stored", data.last_point ? formatDateTime(data.last_point) : "None yet"],
            ["Members with alerts on", String(data.alerts_on)],
            ["Alerts sent, last 7 days", String(data.alerts_7d)],
            ["Members' picks compared, 30 days", String(data.calls_30d)],
            ["Weeks published", String(data.weeks)],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl bg-muted/60 p-3">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="mt-1 font-extrabold tnum">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="card-surface space-y-4 p-5" aria-labelledby="market-money-title">
        <h2 id="market-money-title" className="text-xl">
          Pro and sponsor
        </h2>
        <label className="flex items-start justify-between gap-4 rounded-2xl border border-border p-4">
          <span>
            <span className="block text-sm font-semibold">
              Alerts and the breakdown need Puntr Pro
            </span>
            <span className="mt-0.5 block text-sm text-muted-foreground">
              Off means both are free for every member. Check that Polymarket allows paid use before
              you turn this on.
            </span>
          </span>
          <Switch checked={data.pro_required} disabled={busy} onCheckedChange={setPro} />
        </label>
        <form onSubmit={saveSponsor} className="flex flex-wrap items-end gap-2">
          <label className="min-w-0 flex-1 text-sm font-medium sm:max-w-xs">
            Sponsor of Puntr v the market
            <Input
              value={sponsor}
              onChange={(e) => setSponsor(e.target.value)}
              maxLength={60}
              placeholder="No sponsor"
              className="mt-1"
              autoComplete="off"
            />
          </label>
          <Button type="submit" disabled={busy || sponsor.trim() === data.sponsor}>
            Save sponsor
          </Button>
        </form>
        <p className="text-sm text-muted-foreground">
          Leave it empty to hide the sponsor line. Bookmakers can't sponsor this series.
        </p>
      </section>
    </div>
  );
}
