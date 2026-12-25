import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Activity, CheckCircle2, AlertTriangle, XCircle, RefreshCw } from "lucide-react";
import { AppShell, PageHeading } from "@/components/layout/app-shell";
import { supabase } from "@/integrations/supabase/client";
import { getPublicServiceStatus } from "@/lib/service-status.functions";
type State = "online" | "maintenance" | "offline";
type Row = {
  service_key: string;
  name: string;
  category: string;
  status: State;
  description: string | null;
  is_coming_soon: boolean;
  last_checked_at: string | null;
  updated_at: string;
};
export const Route = createFileRoute("/status")({
  loader: () => getPublicServiceStatus(),
  head: () => ({
    meta: [
      { title: "System Status | Puntr" },
      { name: "description", content: "Live operational status of Puntr services and features." },
      { name: "robots", content: "index,follow" },
    ],
  }),
  component: StatusPage,
});
function StatusPage() {
  const initialRows = Route.useLoaderData() as Row[];
  const [rows, setRows] = useState<Row[]>(initialRows ?? []);
  const [loading, setLoading] = useState(false);
  const [lastRefresh, setLastRefresh] = useState<string | null>(
    initialRows?.length ? new Date().toISOString() : null,
  );
  async function load() {
    try {
      const data = await getPublicServiceStatus();
      setRows(data as Row[]);
      setLastRefresh(new Date().toISOString());
    } catch {
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), 60000);
    const channel = supabase
      .channel("public-service-status")
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "service_status" },
        () => void load(),
      )
      .subscribe();
    return () => {
      clearInterval(timer);
      void supabase.removeChannel(channel);
    };
  }, []);
  const counts = useMemo(
    () => ({
      online: rows.filter((r) => r.status === "online").length,
      maintenance: rows.filter((r) => r.status === "maintenance").length,
      offline: rows.filter((r) => r.status === "offline").length,
    }),
    [rows],
  );
  const groups = useMemo(() => Array.from(new Set(rows.map((r) => r.category))), [rows]);
  const fmt = (v: string | null) =>
    v
      ? new Intl.DateTimeFormat("en-ZA", { dateStyle: "medium", timeStyle: "short" }).format(
          new Date(v),
        )
      : "Awaiting first check";
  const statusLabel = (s: State) =>
    s === "online" ? "Operational" : s === "maintenance" ? "Maintenance" : "Offline";
  const statusIcon = (s: State) =>
    s === "online" ? (
      <CheckCircle2 className="size-4 text-emerald-500" />
    ) : s === "maintenance" ? (
      <AlertTriangle className="size-4 text-amber-500" />
    ) : (
      <XCircle className="size-4 text-destructive" />
    );
  return (
    <AppShell>
      <PageHeading
        art="chat"
        title="System Status"
        subtitle="A transparent view of Puntr’s services, platform infrastructure and feature availability."
      />
      <section className="card-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Activity className="size-4 text-primary" /> Platform availability
          </div>
          <button
            onClick={() => void load()}
            className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs font-semibold hover:bg-muted"
          >
            <RefreshCw className="size-3.5" /> Refresh
          </button>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2">
          <div className="rounded-xl bg-emerald-500/10 p-3">
            <p className="text-2xl font-bold tabular-nums">{counts.online}</p>
            <p className="text-xs text-muted-foreground">Operational</p>
          </div>
          <div className="rounded-xl bg-amber-500/10 p-3">
            <p className="text-2xl font-bold tabular-nums">{counts.maintenance}</p>
            <p className="text-xs text-muted-foreground">Maintenance</p>
          </div>
          <div className="rounded-xl bg-destructive/10 p-3">
            <p className="text-2xl font-bold tabular-nums">{counts.offline}</p>
            <p className="text-xs text-muted-foreground">Offline</p>
          </div>
        </div>
        <p className="mt-4 text-xs text-muted-foreground">
          Page refreshed: {fmt(lastRefresh)} · Automated infrastructure audits run every 6 hours.
          Changes sync live.
        </p>
      </section>
      {loading ? (
        <div className="mt-5 h-48 animate-pulse rounded-xl bg-muted" />
      ) : (
        groups.map((group) => (
          <section key={group} className="mt-6">
            <h2 className="mb-3 text-sm font-bold text-muted-foreground">{group}</h2>
            <div className="overflow-hidden rounded-xl border border-border bg-card">
              {rows
                .filter((r) => r.category === group)
                .map((r, i) => (
                  <div
                    key={r.service_key}
                    className={
                      "flex items-start gap-3 px-4 py-4 " + (i ? "border-t border-border" : "")
                    }
                  >
                    {statusIcon(r.status)}
                    <div className="min-w-[min(100%,14rem)] flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold">{r.name}</p>
                        <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold">
                          {r.is_coming_soon ? "Coming soon" : statusLabel(r.status)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {r.description ?? "Service health monitored automatically."}
                      </p>
                      <p className="mt-1 text-[10px] text-muted-foreground">
                        Last checked: {fmt(r.last_checked_at)}
                      </p>
                    </div>
                  </div>
                ))}
            </div>
          </section>
        ))
      )}
      <section className="card-surface mt-7 p-5">
        <h2 className="font-semibold">Need help?</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          If an issue isn’t reflected here, contact Support or send us feedback.
        </p>
        <div className="mt-3 flex flex-wrap gap-4 text-sm font-semibold text-primary">
          <Link to="/support">Support Center</Link>
          <Link to="/feedback">Report an issue</Link>
        </div>
      </section>
    </AppShell>
  );
}
