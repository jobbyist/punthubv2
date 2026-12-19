import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "@tanstack/react-router";
import { BellRing, CalendarClock, Settings2 } from "lucide-react";
import type { SupabaseClient } from "@supabase/supabase-js";

import { useSession } from "@/components/session";
import { trackEvent } from "@/lib/analytics";
import { supabase } from "@/integrations/supabase/client";
import { DiscoverAlertsDrawer } from "@/components/discover/discover-alerts-drawer";
import { PUSH_CHANGED_EVENT } from "@/lib/push-notifications";

type AlertState = {
  follows: number;
  push: boolean;
  live: boolean;
  matchday: boolean;
  inApp: boolean;
  email: boolean;
};

export function DiscoverMatchdayAlerts() {
  const { t } = useTranslation("predictions");
  const { user } = useSession();
  const [state, setState] = useState<AlertState | null>(null);
  const [loading, setLoading] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  // Bumped after a change in the drawer (or a push opt-in elsewhere) so the summary re-reads saved settings.
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => setVersion((v) => v + 1), []);
  const db = supabase as unknown as SupabaseClient;

  useEffect(() => {
    window.addEventListener(PUSH_CHANGED_EVENT, refresh);
    return () => window.removeEventListener(PUSH_CHANGED_EVENT, refresh);
  }, [refresh]);

  const userId = user?.id;
  useEffect(() => {
    if (!userId) {
      setLoading(false);
      return;
    }
    let active = true;
    void Promise.all([
      db
        .from("notification_preferences")
        .select("push_enabled,live_score_alerts,categories,in_app_enabled,email_enabled")
        .eq("user_id", userId)
        .maybeSingle(),
      db
        .from("team_follows")
        .select("team_name", { count: "exact", head: true })
        .eq("user_id", userId),
    ])
      .then(([pref, follows]) => {
        if (!active) return;
        const p = pref.data as {
          push_enabled?: boolean;
          live_score_alerts?: boolean;
          categories?: string[];
          in_app_enabled?: boolean;
          email_enabled?: boolean;
        } | null;
        setState({
          follows: follows.count ?? 0,
          push: Boolean(p?.push_enabled),
          live: Boolean(p?.live_score_alerts),
          matchday: (p?.categories ?? ["account", "service", "matchday"]).includes("matchday"),
          inApp: p?.in_app_enabled ?? true,
          email: p?.email_enabled ?? true,
        });
      })
      .catch(() => {
        if (active)
          setState({
            follows: 0,
            push: false,
            live: false,
            matchday: true,
            inApp: true,
            email: true,
          });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [userId, db, version]);

  const remindersOn = Boolean(
    state && state.follows > 0 && state.matchday && (state.inApp || state.email || state.push),
  );
  const liveOn = Boolean(state?.live && state.push);
  return (
    <section
      className="mb-8 rounded-2xl border border-border bg-card p-4 sm:p-5"
      aria-labelledby="discover-alerts-title"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
            <BellRing className="size-5" />
          </span>
          <div>
            <h2 id="discover-alerts-title" className="font-bold">
              {t("discover.alerts.title")}
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">{t("discover.alerts.body")}</p>
          </div>
        </div>
        {user ? (
          <button
            type="button"
            onClick={() => {
              trackEvent("discover_alerts_manage_clicked");
              setDrawerOpen(true);
            }}
            aria-haspopup="dialog"
            aria-expanded={drawerOpen}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-primary/30 bg-primary-soft px-3 text-xs font-semibold text-primary transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {t("discover.alerts.manage")} <Settings2 className="size-3.5" aria-hidden />
          </button>
        ) : (
          <Link
            to="/join"
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
          >
            {t("discover.alerts.signIn")} <Settings2 className="size-3.5" />
          </Link>
        )}
      </div>
      {!user ? (
        <p className="mt-4 text-sm text-muted-foreground">{t("discover.alerts.guest")}</p>
      ) : loading ? (
        <div className="mt-4 grid gap-2 sm:grid-cols-2" aria-busy="true">
          <div className="h-14 animate-pulse rounded-lg bg-muted" />
          <div className="h-14 animate-pulse rounded-lg bg-muted" />
        </div>
      ) : (
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <div className="flex items-center gap-3 rounded-lg bg-muted/50 p-3">
            <CalendarClock className="size-4 shrink-0 text-primary" />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">
                {t("discover.alerts.teamReminders")}
              </span>
              <span className="block text-xs text-muted-foreground">
                {state?.follows
                  ? t(
                      state.follows === 1
                        ? "discover.alerts.oneTeamFollowed"
                        : "discover.alerts.teamsFollowed",
                      { count: state.follows },
                    )
                  : t("discover.alerts.followTeams")}
              </span>
            </span>
            <span
              className={`shrink-0 text-[11px] font-semibold ${remindersOn ? "text-primary" : "text-muted-foreground"}`}
            >
              {remindersOn ? t("discover.alerts.on") : t("discover.alerts.off")}
            </span>
          </div>
          <div className="flex items-center gap-3 rounded-lg bg-muted/50 p-3">
            <BellRing className="size-4 shrink-0 text-primary" />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">{t("discover.alerts.liveAlerts")}</span>
              <span className="block text-xs text-muted-foreground">
                {liveOn
                  ? t("discover.alerts.pushEnabled")
                  : state?.live && !state.push
                    ? t("discover.alerts.needPush")
                    : t("discover.alerts.optional")}
              </span>
            </span>
            <span
              className={`shrink-0 text-[11px] font-semibold ${liveOn ? "text-primary" : "text-muted-foreground"}`}
            >
              {liveOn ? t("discover.alerts.on") : t("discover.alerts.off")}
            </span>
          </div>
        </div>
      )}
      {user && (
        <DiscoverAlertsDrawer
          open={drawerOpen}
          onOpenChange={(open) => {
            setDrawerOpen(open);
            if (!open) refresh();
          }}
          userId={user.id}
          onChanged={refresh}
        />
      )}
    </section>
  );
}
