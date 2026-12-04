import type { SupabaseClient } from "@supabase/supabase-js";
import { Link } from "@tanstack/react-router";
import {
  AtSign,
  BellRing,
  Check,
  Clock,
  Gift,
  Mail,
  MessageCircle,
  ShieldCheck,
  Smartphone,
  Star,
  Store,
  Swords,
  Target,
  UserRoundCheck,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { useSession } from "@/components/session";
import { BookmakerPicker } from "@/components/onboarding/bookmaker-picker";
import { SocialIcon } from "@/components/social-links";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { points } from "@/lib/format";
import { notifyPointsChanged } from "@/lib/rewards-data";
import {
  claimDeviceQuest,
  isKickoffQuest,
  loadQuests,
  runningInstalled,
  splitKickoff,
  startQuest,
  submitQuest,
  type QuestRow,
  type QuestSummary,
} from "@/lib/quests";
import { enablePushNotifications, getPushStatus, supportsWebPush } from "@/lib/push-notifications";
import type { SocialKey } from "@/lib/social";

const SOCIAL: Record<string, SocialKey> = {
  follow_instagram: "instagram",
  like_facebook: "facebook",
  follow_x: "x",
  follow_tiktok: "tiktok",
  join_whatsapp: "whatsapp",
  join_telegram: "telegram",
};
const ICON: Record<string, LucideIcon> = {
  confirm_email: Mail,
  enable_mfa: ShieldCheck,
  complete_profile: UserRoundCheck,
  verify_identity: UserRoundCheck,
  email_updates: Mail,
  whatsapp_updates: MessageCircle,
  push_notifications: BellRing,
  install_app: Smartphone,
  install_pwa: Smartphone,
  follow_team: Star,
  select_bookmaker: Store,
  first_prediction: Target,
  duel_vote: Swords,
  refer_friend: Users,
};

/**
 * "Get started, earn PuntPoints": every quest is checked before points are given (automatic checks in the database,
 * device checks in the app, or an admin review for social follows).
 */
export function QuestsChecklist({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation("quests");
  const { profile } = useSession();
  const [summary, setSummary] = useState<QuestSummary | null>(null);
  const [failed, setFailed] = useState(false);

  const reload = useCallback(async () => {
    if (!profile) return;
    try {
      const matchday = await (supabase as unknown as SupabaseClient).rpc("kickoff_quests_sync");
      const r = await loadQuests(profile.id);
      setSummary(r.summary);
      const added = r.newlyAwarded + (typeof matchday.data === "number" ? matchday.data : 0);
      if (added > 0) {
        toast.success(t("awarded", { points: points(added) }));
        notifyPointsChanged();
      }
    } catch {
      setFailed(true);
    }
  }, [profile, t]);

  useEffect(() => {
    void reload();
    // Re-check automatic quests when the member comes back to the tab (e.g. after turning on two-step).
    const onFocus = () => void reload();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [reload]);

  if (!profile || failed) return null;
  if (!summary)
    return <section className="card-surface mt-6 h-40 animate-pulse" aria-busy="true" />;

  const pct = summary.total ? Math.round((summary.done / summary.total) * 100) : 0;
  const quests = summary.rows.filter((r) => r.rewarded !== false);
  const visits = summary.rows.filter((r) => r.rewarded === false && r.action_url);
  const groups = splitKickoff(quests);
  const kickoff = compact ? groups.kickoff.filter((r) => r.status !== "verified") : groups.kickoff;
  const other = compact ? [] : groups.other;

  return (
    <section className="card-surface mt-6 overflow-hidden" aria-labelledby="quests-title">
      <div className="border-b border-border bg-foreground p-5 text-background">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-primary">
          <Gift className="size-4" aria-hidden="true" /> {t("eyebrow")}
        </p>
        <h2 id="quests-title" className="mt-1 text-xl text-background">
          {t("title")}
        </h2>
        <p className="mt-1 text-sm text-background/70">
          {t("subtitle", { available: points(summary.available) })}
        </p>
        <div className="mt-4 flex items-center gap-3">
          <div
            className="h-2 flex-1 bg-background/20"
            role="progressbar"
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={t("progressLabel")}
          >
            <div
              className="h-full bg-primary transition-all duration-700"
              style={{ width: `${pct}%` }}
            />
          </div>
          <span className="text-xs font-bold tnum">
            {t("progress", { done: summary.done, total: summary.total })}
          </span>
        </div>
        <p className="mt-2 text-xs text-background/70">
          {t("earned", { earned: points(summary.earned) })}
        </p>
      </div>
      <ul className="divide-y divide-border">
        {kickoff.map((r) => (
          <QuestItem key={r.code} row={r} onChange={() => void reload()} />
        ))}
      </ul>
      {other.length > 0 && (
        <>
          <h3 className="border-y border-border bg-muted px-4 py-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
            {t("more")}
          </h3>
          <ul className="divide-y divide-border">
            {other.map((r) => (
              <QuestItem key={r.code} row={r} onChange={() => void reload()} />
            ))}
          </ul>
        </>
      )}
      {visits.length > 0 && (
        <div className="border-t border-border p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
            {t("stayConnected")}
          </p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {visits.map((v) => {
              const key = SOCIAL[v.code];
              return (
                <li key={v.code}>
                  <a
                    href={v.action_url ?? "#"}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex items-center gap-2 border border-border px-3 py-1.5 text-xs font-semibold hover:border-primary hover:text-primary"
                  >
                    {key && <SocialIcon name={key} className="size-4" />}
                    {v.title}
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {compact && (
        <div className="border-t border-border p-4 text-sm">
          <Link
            to="/account"
            hash="get-started"
            className="font-semibold text-primary hover:underline"
          >
            {t("seeAll")}
          </Link>
        </div>
      )}
      <p className="border-t border-border px-5 py-3 text-[11px] text-muted-foreground">
        {t("fineprint")}
      </p>
    </section>
  );
}

function QuestItem({ row, onChange }: { row: QuestRow; onChange: () => void }) {
  const { t } = useTranslation("quests");
  const [handle, setHandle] = useState("");
  const [busy, setBusy] = useState(false);
  const social = SOCIAL[row.code];
  const Icon = ICON[row.code] ?? AtSign;
  const done = row.status === "verified";
  const kickoffCode = isKickoffQuest(row.code) ? row.code : null;
  const title = kickoffCode ? t(`kickoff.quest.${kickoffCode}.title`) : row.title;
  const description = kickoffCode ? t(`kickoff.quest.${kickoffCode}.description`) : row.description;

  async function open() {
    try {
      await startQuest(row.code);
    } catch {
      /* the link still opens; submitting will ask to open it first */
    }
    if (row.action_url?.startsWith("http"))
      window.open(row.action_url, "_blank", "noopener,noreferrer");
    onChange();
  }
  async function submit() {
    setBusy(true);
    try {
      await submitQuest(row.code, handle);
      toast.success(t("submitted"));
      onChange();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      toast.error(
        t(
          `error.${["open_link_first", "too_soon", "bad_evidence"].includes(msg) ? msg : "generic"}`,
        ),
      );
    } finally {
      setBusy(false);
    }
  }
  async function claimDevice() {
    const code = row.code as "install_pwa" | "push_notifications";
    if (code === "install_pwa" && !runningInstalled()) {
      window.dispatchEvent(new Event("puntr:request-install"));
      toast.info(
        t("installPrompt", {
          defaultValue:
            "Install Puntr, then open it from your home screen and tap Check to claim your points.",
        }),
      );
      return;
    }
    if (code === "push_notifications" && !supportsWebPush()) {
      toast.error(
        t("error.pushUnsupported", {
          defaultValue: "Push notifications are not supported by this browser.",
        }),
      );
      return;
    }
    setBusy(true);
    try {
      if (code === "push_notifications") {
        await enablePushNotifications("account");
        const status = await getPushStatus();
        if (!status.enabled || status.activeCount < 1) throw new Error("push_subscription_missing");
      }
      const n = await claimDeviceQuest(code);
      if (n > 0) {
        toast.success(t("awarded", { points: points(n) }));
        notifyPointsChanged();
      }
      onChange();
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      toast.error(
        message.includes("permission") || message.includes("blocked")
          ? t("error.pushOff")
          : message.includes("supported")
            ? t("error.pushUnsupported", {
                defaultValue: "Push notifications are not supported by this browser.",
              })
            : t("error.generic"),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className={`flex flex-wrap items-start gap-3 p-4 ${done ? "bg-primary-soft/30" : ""}`}>
      <span
        className={`grid size-10 shrink-0 place-items-center ${done ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"}`}
      >
        {done ? (
          <Check className="size-5" aria-hidden="true" />
        ) : social ? (
          <SocialIcon name={social} className="size-5" />
        ) : (
          <Icon className="size-5" aria-hidden="true" />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
          {title}
          <span className="bg-foreground px-1.5 py-0.5 text-[11px] font-bold text-background tnum">
            +{points(row.points)}
          </span>
          {row.coming_soon && (
            <span className="border border-border px-1.5 text-[11px] text-muted-foreground">
              {t("soon")}
            </span>
          )}
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
        {row.status === "submitted" && (
          <p className="mt-1 flex items-center gap-1 text-xs text-primary">
            <Clock className="size-3.5" aria-hidden="true" />{" "}
            {t("checking", { handle: row.evidence ?? "" })}
          </p>
        )}
        {row.status === "rejected" && (
          <p className="mt-1 text-xs text-destructive">
            {t("rejected")}
            {row.reviewNote ? ` ${row.reviewNote}` : ""}
          </p>
        )}
        {!done &&
          !row.coming_soon &&
          row.verification === "review" &&
          (row.status === "started" || row.status === "rejected") && (
            <div className="mt-2 flex flex-wrap gap-2">
              <Input
                className="h-9 max-w-[240px]"
                placeholder={row.handle_label ?? t("handle")}
                value={handle}
                maxLength={120}
                onChange={(e) => setHandle(e.target.value)}
              />
              <Button
                size="sm"
                disabled={busy || handle.trim().length < 2}
                onClick={() => void submit()}
              >
                {t("submit")}
              </Button>
            </div>
          )}
      </div>
      <div className="shrink-0">
        {done ? (
          <span className="text-xs font-semibold text-primary">{t("done")}</span>
        ) : row.coming_soon ? null : row.verification === "review" ? (
          row.status === "todo" && (
            <Button size="sm" onClick={() => void open()}>
              {t(`cta.${row.code}`, { defaultValue: t("cta.open") })}
            </Button>
          )
        ) : row.code === "select_bookmaker" ? null : row.verification === "device" ? (
          <Button size="sm" disabled={busy} onClick={() => void claimDevice()}>
            {row.code === "push_notifications"
              ? t("cta.enablePush", { defaultValue: "Enable notifications" })
              : row.code === "install_pwa"
                ? runningInstalled()
                  ? t("cta.check")
                  : t("cta.installApp", { defaultValue: "Install app" })
                : t("cta.check")}
          </Button>
        ) : row.action_url ? (
          <Button asChild size="sm" variant="outline">
            <a href={row.action_url}>{t("cta.go")}</a>
          </Button>
        ) : null}
      </div>
      {row.code === "select_bookmaker" && !done && (
        <div className="w-full">
          <BookmakerPicker done={done} onSaved={onChange} />
        </div>
      )}
    </li>
  );
}
