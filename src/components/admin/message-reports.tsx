import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useAsync } from "@/hooks/use-async";
import { supabase } from "@/integrations/supabase/client";
import { formatDateTime } from "@/lib/format";

/** Open reports on direct messages. The text is the copy kept when the member reported it. */
export function MessageReports() {
  const { t } = useTranslation("admin");
  const [tick, setTick] = useState(0);
  const { data, failed } = useAsync(async () => {
    const { data: rows, error } = await supabase
      .from("dm_reports")
      .select("id, reporter_id, reported_id, snapshot, reason, note, created_at")
      .is("resolved_at", null)
      .order("created_at", { ascending: true })
      .limit(50);
    if (error) throw error;
    const ids = [...new Set(rows.flatMap((r) => [r.reporter_id, r.reported_id]))];
    const names = new Map<string, string>();
    if (ids.length > 0) {
      const { data: people } = await supabase.from("profiles").select("id, username").in("id", ids);
      for (const p of people ?? []) names.set(p.id, p.username);
    }
    return rows.map((r) => ({
      ...r,
      reporter: names.get(r.reporter_id) ?? r.reporter_id,
      reported: names.get(r.reported_id) ?? r.reported_id,
    }));
  }, [tick]);

  async function resolve(id: string) {
    const { data: me } = await supabase.auth.getUser();
    const { error } = await supabase
      .from("dm_reports")
      .update({ resolved_at: new Date().toISOString(), resolved_by: me.user?.id ?? null })
      .eq("id", id);
    if (error) return void toast.error(t("reports.error"));
    toast.success(t("reports.resolved"));
    setTick((n) => n + 1);
  }

  return (
    <section aria-labelledby="message-reports-title">
      <h2 id="message-reports-title" className="text-lg">
        {t("reports.messages.title")}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">{t("reports.messages.body")}</p>
      {failed ? (
        <p className="mt-3 text-sm text-destructive">{t("reports.error")}</p>
      ) : !data || data.length === 0 ? (
        <p className="card-surface mt-3 p-4 text-sm text-muted-foreground">
          {t("reports.messages.empty")}
        </p>
      ) : (
        <ul className="mt-3 space-y-4">
          {data.map((r) => (
            <li key={r.id} className="card-surface p-4">
              <p className="text-xs text-muted-foreground tnum">{formatDateTime(r.created_at)}</p>
              <p className="mt-1 text-sm">
                {t("reports.messages.who", { reporter: r.reporter, reported: r.reported })}
              </p>
              <blockquote className="mt-2 whitespace-pre-wrap break-words rounded-xl bg-muted p-3 text-sm">
                {r.snapshot}
              </blockquote>
              <p className="mt-2 text-sm">
                <span className="font-medium">{t("reports.reason")}:</span>{" "}
                {t(`reports.messages.reasons.${r.reason}`)}
                {r.note ? `. ${r.note}` : ""}
              </p>
              <Button variant="outline" className="mt-3" onClick={() => void resolve(r.id)}>
                {t("reports.resolve")}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
