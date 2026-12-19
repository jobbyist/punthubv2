import { useEffect, useState } from "react";
import { Bell, BellOff, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { useSession } from "@/components/session";
import {
  PUSH_CHANGED_EVENT,
  disablePushNotifications,
  enablePushNotifications,
  getPushStatus,
  hasDevicePushSubscription,
  supportsWebPush,
} from "@/lib/push-notifications";
import { PUSH_STATE_LABEL_KEYS, devicePushState } from "@/lib/notification-settings";
import { cn } from "@/lib/utils";

/**
 * Push opt-in for this device. Browser support is only checked after mount (the server cannot know it), and the
 * control only reports "on" when this device can actually receive notifications.
 */
export function PushNotificationSettings({ className }: { className?: string }) {
  const { user } = useSession();
  const { t } = useTranslation("account");
  const [supported, setSupported] = useState<boolean | null>(null);
  const [accountEnabled, setAccountEnabled] = useState(false);
  const [deviceSubscribed, setDeviceSubscribed] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let active = true;
    const isSupported = supportsWebPush();
    setSupported(isSupported);
    if (!user || !isSupported) {
      setPermission(isSupported ? Notification.permission : "unsupported");
      setLoading(false);
      return;
    }
    setLoading(true);
    void Promise.all([getPushStatus(), hasDevicePushSubscription()])
      .then(([status, subscribed]) => {
        if (!active) return;
        setAccountEnabled(status.enabled);
        setPermission(status.permission);
        setDeviceSubscribed(subscribed);
        setLoadError(false);
      })
      .catch(() => {
        if (!active) return;
        setLoadError(true);
        setPermission(Notification.permission);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  const state = devicePushState({
    supported: supported === true,
    permission,
    accountEnabled,
    deviceSubscribed,
  });

  async function run(action: "enable" | "disable") {
    setBusy(true);
    try {
      if (action === "disable") {
        await disablePushNotifications();
        setAccountEnabled(false);
        setDeviceSubscribed(false);
        toast.success(t("pushNotifications.disabled"));
      } else {
        await enablePushNotifications();
        setAccountEnabled(true);
        setDeviceSubscribed(await hasDevicePushSubscription());
        toast.success(t("pushNotifications.enabled"));
      }
      window.dispatchEvent(new Event(PUSH_CHANGED_EVENT));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("pushNotifications.error"));
    } finally {
      if (supportsWebPush()) setPermission(Notification.permission);
      setBusy(false);
    }
  }

  const checking = supported === null || loading;
  const statusLabel = checking ? t("pushNotifications.loading") : t(PUSH_STATE_LABEL_KEYS[state]);

  return (
    <section className={cn("card-surface mt-6 p-5", className)} aria-busy={checking || busy}>
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
          {state === "on" ? <Bell className="size-5" /> : <BellOff className="size-5" />}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">{t("pushNotifications.title")}</h2>
            <span
              className={cn(
                "rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                state === "on" && !checking
                  ? "bg-primary-soft text-primary"
                  : "bg-muted text-muted-foreground",
              )}
              role="status"
            >
              {statusLabel}
            </span>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{t("pushNotifications.body")}</p>
          {!checking && state === "unsupported" && (
            <p className="mt-2 text-xs text-muted-foreground">
              {t("pushNotifications.unsupported")}
            </p>
          )}
          {!checking && state === "blocked" && (
            <p className="mt-2 text-xs text-amber-700 dark:text-amber-400">
              {t("pushNotifications.blocked")}
            </p>
          )}
          {!checking && state === "otherDevice" && (
            <p className="mt-2 text-xs text-muted-foreground">
              {t("pushNotifications.otherDevice")}
            </p>
          )}
          {!checking && loadError && (
            <p className="mt-2 text-xs text-amber-700 dark:text-amber-400">
              {t("pushNotifications.statusError")}
            </p>
          )}
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {state !== "on" && (
          <Button
            disabled={checking || busy || state === "unsupported" || state === "blocked"}
            onClick={() => void run("enable")}
          >
            {busy && <LoaderCircle className="mr-2 size-4 animate-spin" />}
            {busy
              ? t("pushNotifications.updating")
              : state === "otherDevice"
                ? t("pushNotifications.enableDevice")
                : t("pushNotifications.enable")}
          </Button>
        )}
        {accountEnabled && (
          <Button variant="outline" disabled={checking || busy} onClick={() => void run("disable")}>
            {busy && state === "on" && <LoaderCircle className="mr-2 size-4 animate-spin" />}
            {t("pushNotifications.disable")}
          </Button>
        )}
      </div>
    </section>
  );
}
