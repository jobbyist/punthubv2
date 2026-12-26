import { Link } from "@tanstack/react-router";
import { X } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { ProBadge } from "@/components/pro-badge";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Switch } from "@/components/ui/switch";
import { trackEvent } from "@/lib/analytics";
import { fetchAlerts, saveAlerts, type AlertChoices } from "@/lib/market/api";
import { ALERT_POINTS, ALERTS_A_DAY } from "@/lib/market/moves";
import { cn } from "@/lib/utils";

function Choice<T extends string | number>({
  legend,
  options,
  value,
  onChange,
}: {
  legend: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-semibold">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={o.value === value}
            onClick={() => onChange(o.value)}
            className={cn(
              "min-h-11 rounded-full border px-4 text-sm font-semibold transition-colors",
              o.value === value
                ? "border-ink bg-ink text-ink-foreground"
                : "border-border hover:bg-muted",
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** Choose when Puntr tells you a match has moved. Read fresh each time it opens. */
export function MoveAlertsDrawer({
  open,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (on: boolean) => void;
}) {
  const { t } = useTranslation("market");
  const [choices, setChoices] = useState<AlertChoices | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) return;
    let live = true;
    setFailed(false);
    setChoices(null);
    fetchAlerts()
      // Opening the sheet the first time means "yes, tell me": only the save button turns anything on.
      .then((c) => live && (c ? setChoices({ ...c, enabled: true }) : setFailed(true)))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [open]);

  const set = (patch: Partial<AlertChoices>) => setChoices((c) => (c ? { ...c, ...patch } : c));

  async function save() {
    if (!choices || busy) return;
    setBusy(true);
    try {
      await saveAlerts(choices);
      trackEvent("market_alerts_saved", {
        enabled: choices.enabled,
        points: choices.points,
        scope: choices.scope,
      });
      toast.success(t(choices.enabled ? "moves.alerts.saved" : "moves.alerts.savedOff"));
      onSaved(choices.enabled);
      onOpenChange(false);
    } catch (e) {
      console.error("move alerts save failed", e);
      toast.error(t("moves.alerts.failed"));
    } finally {
      setBusy(false);
    }
  }

  const warn =
    choices?.enabled && choices.allowed
      ? choices.scope === "followed" && choices.follows === 0
        ? "teams"
        : !choices.matchday
          ? "matchday"
          : !choices.phone
            ? "phone"
            : null
      : null;

  return (
    <Drawer open={open} onOpenChange={onOpenChange} shouldScaleBackground={false} autoFocus>
      <DrawerContent className="z-[70] mx-auto flex max-h-[92dvh] w-full max-w-xl flex-col rounded-t-[1.75rem] outline-none">
        <div className="flex items-start justify-between gap-3 px-5 pt-4">
          <div>
            <DrawerTitle className="flex items-center gap-2 font-display text-2xl font-extrabold tracking-tight">
              {t("moves.alerts.title")}
              {choices && !choices.allowed && <ProBadge />}
            </DrawerTitle>
            <DrawerDescription className="mt-1 text-[15px]">
              {t("moves.alerts.lead")}
            </DrawerDescription>
          </div>
          <DrawerClose asChild>
            <Button variant="ghost" size="icon" aria-label={t("moves.alerts.close")}>
              <X className="size-5" />
            </Button>
          </DrawerClose>
        </div>
        <div className="space-y-5 overflow-y-auto px-5 pt-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          {failed ? (
            <p role="alert" className="text-sm text-muted-foreground">
              {t("error")}
            </p>
          ) : !choices ? (
            <div className="h-64 animate-pulse rounded-2xl bg-muted" aria-busy="true" />
          ) : !choices.allowed ? (
            <>
              <p className="text-[15px]">{t("moves.alerts.pro")}</p>
              <Button asChild className="w-full">
                <Link to="/pricing">{t("moves.alerts.seePro")}</Link>
              </Button>
            </>
          ) : (
            <>
              <label className="flex min-h-11 items-center justify-between gap-4 text-[15px] font-semibold">
                {t("moves.alerts.switch")}
                <Switch
                  checked={choices.enabled}
                  onCheckedChange={(enabled) => set({ enabled })}
                  className="scale-125"
                />
              </label>
              <div className={cn("space-y-5", !choices.enabled && "opacity-50")}>
                <Choice
                  legend={t("moves.alerts.size")}
                  options={ALERT_POINTS.map((p) => ({
                    value: p,
                    label: t("moves.alerts.points", { count: p }),
                  }))}
                  value={choices.points}
                  onChange={(points) => set({ points })}
                />
                <Choice
                  legend={t("moves.alerts.scope")}
                  options={[
                    { value: "followed", label: t("moves.alerts.followed") },
                    { value: "all", label: t("moves.alerts.all") },
                  ]}
                  value={choices.scope}
                  onChange={(scope) => set({ scope })}
                />
              </div>
              {warn && (
                <p className="rounded-2xl bg-sun px-4 py-3 text-sm text-sun-ink" role="status">
                  {warn === "teams" ? (
                    <>
                      {t("moves.alerts.noTeams")}{" "}
                      <Link to="/teams" className="font-semibold underline underline-offset-2">
                        {t("moves.alerts.findTeams")}
                      </Link>
                    </>
                  ) : (
                    <>
                      {t(warn === "matchday" ? "moves.alerts.matchdayOff" : "moves.alerts.noPhone")}{" "}
                      <Link
                        to="/account"
                        hash="notification-settings"
                        className="font-semibold underline underline-offset-2"
                      >
                        {t("moves.alerts.settings")}
                      </Link>
                    </>
                  )}
                </p>
              )}
              <p className="text-sm leading-relaxed text-muted-foreground">
                {t("moves.alerts.note", { max: ALERTS_A_DAY })}
              </p>
              <Button size="lg" className="w-full" disabled={busy} onClick={() => void save()}>
                {busy ? t("moves.alerts.saving") : t("moves.alerts.save")}
              </Button>
            </>
          )}
        </div>
      </DrawerContent>
    </Drawer>
  );
}
