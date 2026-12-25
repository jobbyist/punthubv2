import { useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAsync } from "@/hooks/use-async";
import { arenaRpc } from "@/lib/fantasy-access";

interface Pilot {
  story: boolean;
  faceoff: boolean;
  started: number;
  finished: number;
  full: number;
  came_back: number;
  faceoffs: number;
  faceoffs_finished: number;
}

const FEATURES = [
  {
    key: "story",
    name: "Story Mode",
    body: "Interactive episodes, free or in full for credits. Turn it on once an episode is open below.",
  },
  {
    key: "faceoff",
    name: "Face-Off",
    body: "A six-moment match against a friend. Turning it off keeps open matches, but nobody can reach them until it is on again. An unanswered challenge gives its entry back within 15 minutes of its 24 hours running out, on or off.",
  },
] as const;

/** Admin > Fantasy Arena: the pilot's two switches and how it is going. Admins can test while a switch is off. */
export function FantasyArenaPilotAdmin() {
  const [tick, setTick] = useState(0);
  const [busy, setBusy] = useState(false);
  const { data, failed } = useAsync(() => arenaRpc<Pilot>("fantasy_admin_pilot"), [tick]);

  async function set(feature: "story" | "faceoff", name: string, on: boolean) {
    if (
      !window.confirm(
        on
          ? `Turn on ${name} for everyone who has Fantasy Arena access?`
          : `Turn off ${name}? Members keep their progress.`,
      )
    )
      return;
    setBusy(true);
    try {
      await arenaRpc("fantasy_admin_set_pilot", { p_feature: feature, p_on: on });
      toast.success(`${name} is ${on ? "on" : "off"}.`);
      setTick((n) => n + 1);
    } catch {
      toast.error("That did not work. Confirm your two-factor sign-in and try again.");
    } finally {
      setBusy(false);
    }
  }

  if (failed)
    return (
      <p role="alert" className="card-surface p-5 text-sm text-destructive">
        Could not load the pilot. Confirm your two-factor sign-in and refresh.
      </p>
    );
  if (!data) return <div className="puntr-shimmer h-48 rounded-xl" aria-hidden />;
  return (
    <section className="card-surface space-y-5 p-5" aria-labelledby="arena-pilot-title">
      <div>
        <h3 id="arena-pilot-title" className="text-xl font-bold">
          Pilot: Story Mode and Face-Off
        </h3>
        <p className="mt-1 max-w-xl text-sm text-muted-foreground">
          Only people with Fantasy Arena access see these. You and other admins can test them while
          they are off. Nobody can win anything in either.
        </p>
      </div>
      <ul className="divide-y divide-border rounded-xl border border-border">
        {FEATURES.map(({ key, name, body }) => (
          <li key={key} className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <p className="text-sm font-semibold">
                {name}{" "}
                <Badge variant={data[key] ? "default" : "secondary"}>
                  {data[key] ? "On" : "Off"}
                </Badge>
              </p>
              <p className="mt-0.5 max-w-xl text-xs text-muted-foreground">{body}</p>
            </div>
            <Button
              size="sm"
              variant={data[key] ? "outline" : "default"}
              disabled={busy}
              onClick={() => void set(key, name, !data[key])}
            >
              {data[key] ? `Turn off ${name}` : `Turn on ${name}`}
            </Button>
          </li>
        ))}
      </ul>
      <dl className="grid gap-3 sm:grid-cols-3">
        {[
          ["Started an episode", data.started],
          ["Finished an episode", data.finished],
          ["Played the full version", data.full],
          ["Came back within a week", data.came_back],
          ["Face-Offs sent", data.faceoffs],
          ["Face-Offs finished", data.faceoffs_finished],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl bg-muted/60 p-3">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-1 text-lg font-extrabold tnum">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-muted-foreground">
        Episode numbers count members once and leave admins out.
      </p>
    </section>
  );
}
