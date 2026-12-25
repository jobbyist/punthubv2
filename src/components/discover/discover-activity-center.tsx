import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "@tanstack/react-router";
import { Bell, Coins, Gift } from "lucide-react";
import type { SupabaseClient } from "@supabase/supabase-js";

import { useSession } from "@/components/session";
import { supabase } from "@/integrations/supabase/client";
import { formatDateTime } from "@/lib/format";
import { trackEvent } from "@/lib/analytics";

type ActivityItem = {
  id: string;
  title: string;
  detail: string;
  createdAt: string;
  href: string;
  icon: "notice" | "points" | "reward";
};

export function DiscoverActivityCenter() {
  const { t } = useTranslation("predictions");
  const { user } = useSession();
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const db = supabase as unknown as SupabaseClient;

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    let active = true;
    const load = async () => {
      const [notes, ledger, redemptions] = await Promise.all([
        db
          .from("notifications")
          .select("id,title,message,category,target_url,published_at")
          .lte("published_at", new Date().toISOString())
          .or(`recipient_id.is.null,recipient_id.eq.${user.id}`)
          .order("published_at", { ascending: false })
          .limit(8),
        db
          .from("puntpoints_ledger")
          .select("id,points,reason,created_at")
          .eq("user_id", user.id)
          .order("seq", { ascending: false })
          .limit(8),
        db
          .from("redemptions")
          .select("id,status,points,created_at,reward:rewards(title)")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(5),
      ]);
      if (!active) return;
      const next: ActivityItem[] = [];
      for (const n of (notes.data ?? []) as {
        id: string;
        title: string;
        message: string;
        target_url: string | null;
        published_at: string;
      }[]) {
        next.push({
          id: `n:${n.id}`,
          title: n.title,
          detail: n.message,
          createdAt: n.published_at,
          href:
            n.target_url?.startsWith("/") && !n.target_url.startsWith("//")
              ? n.target_url
              : "/account",
          icon: "notice",
        });
      }
      for (const p of (ledger.data ?? []) as {
        id: string;
        points: number;
        reason: string | null;
        created_at: string;
      }[]) {
        next.push({
          id: `p:${p.id}`,
          title:
            p.reason ||
            (p.points >= 0
              ? t("discover.activity.pointsEarned")
              : t("discover.activity.pointsUsed")),
          detail: `${p.points > 0 ? "+" : ""}${p.points.toLocaleString()} PP`,
          createdAt: p.created_at,
          href: "/puntpoints",
          icon: "points",
        });
      }
      for (const r of (redemptions.data ?? []) as {
        id: string;
        status: string;
        points: number;
        created_at: string;
        reward: { title: string } | null;
      }[]) {
        next.push({
          id: `r:${r.id}`,
          title: r.reward?.title || t("discover.activity.redemption"),
          detail: t("discover.activity.redemptionStatus", {
            status: r.status.toLowerCase(),
            points: r.points.toLocaleString(),
          }),
          createdAt: r.created_at,
          href: "/rewards",
          icon: "reward",
        });
      }
      next.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
      setItems(next.slice(0, 5));
    };
    void load()
      .catch(() => {
        if (active) setItems([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user?.id, db]);

  if (!user) return null;
  return (
    <section
      className="mb-8 rounded-2xl border border-border bg-card p-4 sm:p-5"
      aria-labelledby="discover-activity-title"
    >
      <div className="mb-3">
        <h2 id="discover-activity-title" className="font-bold">
          {t("discover.activity.title")}
        </h2>
      </div>
      {loading ? (
        <div className="space-y-2" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <p className="py-3 text-sm text-muted-foreground">{t("discover.activity.empty")}</p>
      ) : (
        <ul className="divide-y divide-border">
          {items.map((item) => {
            const Icon = item.icon === "points" ? Coins : item.icon === "reward" ? Gift : Bell;
            return (
              <li key={item.id}>
                <Link
                  to={item.href as never}
                  onClick={() =>
                    trackEvent("discover_activity_clicked", { destination: item.icon })
                  }
                  className="flex items-center gap-3 py-3 hover:text-primary"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-primary">
                    <Icon className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{item.title}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {item.detail}
                    </span>
                  </span>
                  <span className="shrink-0 text-[10px] text-muted-foreground tnum">
                    {formatDateTime(new Date(item.createdAt))}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
