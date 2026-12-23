import { useState } from "react";
import { toast } from "sonner";
import { useAsync } from "@/hooks/use-async";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { adminUpdateServiceStatus } from "@/lib/service-status.functions";
import { adminListServiceStatus } from "@/lib/service-status-admin.functions";
export function ServiceStatusAdmin() {
  const [nonce, setNonce] = useState(0);
  const data = useAsync(() => adminListServiceStatus(), [nonce]);
  const [values, setValues] = useState<Record<string, { status: string; message: string }>>({});
  async function save(key: string) {
    const v = values[key];
    if (!v) return;
    try {
      const r = await adminUpdateServiceStatus({
        data: { serviceKey: key, status: v.status, message: v.message },
      });
      if (!r.ok) throw new Error(r.message);
      toast.success("Service status updated");
      setNonce((n) => n + 1);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not update service status");
    }
  }
  if (data.loading) return <div className="h-40 animate-pulse rounded-xl bg-muted" />;
  if (data.failed || !data.data)
    return <p className="text-sm text-destructive">Could not load service status controls.</p>;
  return (
    <div className="space-y-4">
      <div className="card-surface p-4">
        <h3 className="font-semibold">Public service status</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Override automated health checks per service. Choose Automatic to return control to the
          six-hour audit.
        </p>
      </div>
      {data.data.map((r) => {
        const v = values[r.service_key] ?? {
          status: r.manual_status ?? "automatic",
          message: r.manual_message ?? "",
        };
        return (
          <section
            key={r.service_key}
            className="card-surface grid gap-3 p-4 sm:grid-cols-[1fr_180px_1.2fr_auto] sm:items-center"
          >
            <div>
              <p className="text-sm font-semibold">{r.name}</p>
              <p className="text-xs text-muted-foreground">
                {r.category} · Current: {r.status}
              </p>
            </div>
            <select
              className="h-10 rounded-lg border border-border bg-background px-3 text-sm"
              value={v.status}
              onChange={(e) =>
                setValues((s) => ({ ...s, [r.service_key]: { ...v, status: e.target.value } }))
              }
            >
              <option value="automatic">Automatic</option>
              <option value="online">Online</option>
              <option value="maintenance">Maintenance</option>
              <option value="offline">Offline</option>
            </select>
            <Input
              value={v.message}
              onChange={(e) =>
                setValues((s) => ({ ...s, [r.service_key]: { ...v, message: e.target.value } }))
              }
              placeholder="Optional public status note"
              maxLength={240}
            />
            <Button size="sm" onClick={() => void save(r.service_key)}>
              Save
            </Button>
          </section>
        );
      })}
    </div>
  );
}
