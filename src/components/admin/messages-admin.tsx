import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useAsync } from "@/hooks/use-async";
import {
  DM_PAUSE_DAYS,
  fetchDmOverview,
  fetchDmReports,
  liftDmPause,
  resolveDmReport,
  setDmEnabled,
  type DmAdminReport,
  type DmPauseDays,
} from "@/lib/direct-messages-admin";
import { formatDate, formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

const panel = "card-surface p-5";

/** Admin > Messages: the platform switch, the reports queue and paused members. */
export function MessagesAdminTab() {
  const { t } = useTranslation("admin");
  const [tick, setTick] = useState(0);
  const [open, setOpen] = useState(true);
  const [busy, setBusy] = useState(false);
  const [switchTo, setSwitchTo] = useState<boolean | null>(null);
  const overview = useAsync(() => fetchDmOverview(), [tick]);
  const reports = useAsync(() => fetchDmReports(open), [tick, open]);

  async function act(action: () => Promise<unknown>, done: string) {
    setBusy(true);
    try {
      await action();
      toast.success(done);
      setTick((n) => n + 1);
    } catch {
      toast.error(t("messages.error"));
    } finally {
      setBusy(false);
    }
  }

  const o = overview.data;
  const stats = o
    ? ([
        ["openReports", o.open_reports],
        ["optedIn", o.opted_in],
        ["activeChats", o.active_chats_7d],
        ["messages", o.messages_7d],
      ] as const)
    : [];

  return (
    <div className="space-y-5">
      <section className={panel}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="text-lg">{t("messages.switchTitle")}</h3>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              {t(o?.enabled ? "messages.switchOn" : "messages.switchOff")}
            </p>
          </div>
          <Switch
            aria-label={t("messages.switchTitle")}
            checked={o?.enabled ?? false}
            disabled={!o || busy}
            onCheckedChange={setSwitchTo}
            className="h-8 w-14 [&>span]:size-7 [&>span]:data-[state=checked]:translate-x-6"
          />
        </div>
        {overview.failed && (
          <p className="mt-3 text-sm text-destructive">{t("messages.loadError")}</p>
        )}
        <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {stats.map(([key, value]) => (
            <div key={key} className="flex flex-col-reverse justify-end rounded-2xl bg-muted p-4">
              <dt className="mt-1 text-[13px] leading-snug text-muted-foreground">
                {t(`messages.stats.${key}`)}
              </dt>
              <dd className="font-display text-2xl font-extrabold leading-none tnum">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-[13px] text-muted-foreground">{t("messages.privacy")}</p>
      </section>

      <section className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg">{t("messages.reports")}</h3>
          <div className="flex gap-2" role="group" aria-label={t("messages.reports")}>
            {([true, false] as const).map((v) => (
              <Button
                key={String(v)}
                variant={open === v ? "default" : "outline"}
                aria-pressed={open === v}
                className="min-h-11 rounded-full px-5"
                onClick={() => setOpen(v)}
              >
                {t(v ? "messages.open" : "messages.closed")}
              </Button>
            ))}
          </div>
        </div>
        {reports.failed ? (
          <p className="mt-4 text-sm text-destructive">{t("messages.loadError")}</p>
        ) : !reports.data ? (
          <div className="puntr-shimmer mt-4 h-32 rounded-2xl" aria-busy="true" />
        ) : reports.data.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">
            {t(open ? "messages.noneOpen" : "messages.noneClosed")}
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {reports.data.map((r) => (
              <ReportCard key={r.id} report={r} busy={busy} act={act} />
            ))}
          </ul>
        )}
      </section>

      <section className={panel}>
        <h3 className="text-lg">{t("messages.paused")}</h3>
        {!o || o.paused.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">{t("messages.pausedNone")}</p>
        ) : (
          <ul className="mt-1 divide-y divide-border">
            {o.paused.map((p) => (
              <li
                key={p.user_id}
                className="flex min-h-16 flex-wrap items-center justify-between gap-3 py-2"
              >
                <span>
                  <a href={`/u/${p.username}`} className="font-semibold hover:underline">
                    {p.username}
                  </a>
                  <span className="block text-[13px] text-muted-foreground tnum">
                    {t("messages.until", { date: formatDate(p.until) })}
                  </span>
                </span>
                <Button
                  variant="outline"
                  className="min-h-11 rounded-full"
                  disabled={busy}
                  onClick={() =>
                    void act(
                      () => liftDmPause(p.user_id),
                      t("messages.lifted", { username: p.username }),
                    )
                  }
                >
                  {t("messages.lift")}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <AlertDialog open={switchTo !== null} onOpenChange={(v) => !v && setSwitchTo(null)}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t(switchTo ? "messages.confirmOnTitle" : "messages.confirmOffTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t(switchTo ? "messages.confirmOnBody" : "messages.confirmOffBody")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-11 rounded-full">
              {t("messages.cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              className="min-h-11 rounded-full"
              onClick={() => {
                const on = switchTo === true;
                void act(
                  () => setDmEnabled(on),
                  t(on ? "messages.switchedOn" : "messages.switchedOff"),
                );
              }}
            >
              {t(switchTo ? "messages.confirmOn" : "messages.confirmOff")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function ReportCard({
  report: r,
  busy,
  act,
}: {
  report: DmAdminReport;
  busy: boolean;
  act: (action: () => Promise<unknown>, done: string) => Promise<void>;
}) {
  const { t } = useTranslation("admin");
  const [days, setDays] = useState<DmPauseDays>(7);
  const reported = r.reported_username ?? t("messages.deleted");
  return (
    <li className="rounded-2xl border border-border p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-destructive/10 px-3 py-1 text-[13px] font-bold text-destructive">
          {t(`messages.reason.${r.reason}`)}
        </span>
        {r.reporters_30d > 1 && (
          <span className="rounded-full bg-sun px-3 py-1 text-[13px] font-bold text-sun-ink">
            {t("messages.pattern", { count: r.reporters_30d })}
          </span>
        )}
        <span className="text-[13px] text-muted-foreground tnum sm:ml-auto">
          {formatDateTime(r.created_at)}
        </span>
      </div>
      <blockquote className="mt-3 whitespace-pre-wrap break-words rounded-2xl bg-muted px-4 py-3 text-base leading-snug">
        {r.snapshot}
      </blockquote>
      <dl className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
        <Fact label={t("messages.sentBy")}>
          {r.reported_username ? (
            <a href={`/u/${r.reported_username}`} className="font-semibold hover:underline">
              {r.reported_username}
            </a>
          ) : (
            reported
          )}
        </Fact>
        <Fact label={t("messages.reportedBy")}>{r.reporter_username ?? t("messages.deleted")}</Fact>
        {r.reported_paused_until && (
          <Fact label={t("messages.pauseNow")}>{formatDate(r.reported_paused_until)}</Fact>
        )}
        {r.note && (
          <Fact label={t("messages.note")} wide>
            {r.note}
          </Fact>
        )}
      </dl>
      {r.resolved_at ? (
        <p className="mt-3 text-sm text-muted-foreground">
          {t(`messages.outcome.${r.outcome ?? "no_action"}`, {
            admin: r.resolved_by_username ?? t("messages.deleted"),
            date: formatDate(r.resolved_at),
          })}
        </p>
      ) : (
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-4">
          {r.reported_id && (
            <>
              <div
                className="flex rounded-full bg-muted p-1"
                role="radiogroup"
                aria-label={t("messages.pauseFor")}
              >
                {DM_PAUSE_DAYS.map((d) => (
                  <button
                    key={d}
                    type="button"
                    role="radio"
                    aria-checked={days === d}
                    onClick={() => setDays(d)}
                    className={cn(
                      "min-h-9 rounded-full px-3 text-sm font-semibold",
                      days === d ? "bg-card shadow-sm" : "text-muted-foreground",
                    )}
                  >
                    {t("messages.days", { count: d })}
                  </button>
                ))}
              </div>
              <Button
                variant="destructive"
                className="min-h-11 rounded-full px-5"
                disabled={busy}
                onClick={() =>
                  void act(
                    () => resolveDmReport(r.id, days),
                    t("messages.pausedDone", { username: reported, count: days }),
                  )
                }
              >
                {t("messages.pause")}
              </Button>
            </>
          )}
          <Button
            variant="outline"
            className="min-h-11 rounded-full px-5"
            disabled={busy}
            onClick={() => void act(() => resolveDmReport(r.id, 0), t("messages.closedDone"))}
          >
            {t("messages.noAction")}
          </Button>
        </div>
      )}
    </li>
  );
}

function Fact({
  label,
  wide = false,
  children,
}: {
  label: string;
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("flex gap-2", wide && "sm:col-span-2")}>
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}
