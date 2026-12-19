import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Users } from "lucide-react";
import { useTranslation } from "react-i18next";

import { ProBadge } from "@/components/pro-badge";
import { useSession } from "@/components/session";
import { UserAvatar } from "@/components/user-avatar";
import { trackEvent } from "@/lib/analytics";
import { formatDateTime } from "@/lib/format";
import { FOLLOWS_CHANGED_EVENT } from "@/lib/member-follows";
import { fetchFeed, type FeedPick } from "@/lib/pick-data";
import { selectionLabel } from "@/lib/pick-labels";

const SHOWN = 4;

/**
 * Matchday Hub card: the latest public picks from members you follow (AI profiles carry their label). Signed-in
 * members only. With no follows yet it points to the leaderboards to find people worth following.
 */
export function DiscoverFollowing() {
  const { t } = useTranslation("community");
  const { t: tm } = useTranslation("match");
  const { user } = useSession();
  const [items, setItems] = useState<FeedPick[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [version, setVersion] = useState(0);
  const userId = user?.id;

  useEffect(() => {
    const bump = () => setVersion((v) => v + 1);
    window.addEventListener(FOLLOWS_CHANGED_EVENT, bump);
    return () => window.removeEventListener(FOLLOWS_CHANGED_EVENT, bump);
  }, []);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    fetchFeed({ sort: "following", userId, limit: SHOWN })
      .then((rows) => {
        if (!active) return;
        setItems(rows);
        setFailed(false);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [userId, version]);

  if (!userId) return null;

  return (
    <section
      className="mb-8 rounded-2xl border border-border bg-card p-4 sm:p-5"
      aria-labelledby="discover-following-title"
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
            <Users className="size-5" aria-hidden />
          </span>
          <div>
            <h2 id="discover-following-title" className="font-bold">
              {t("following.title")}
            </h2>
            <p className="text-xs text-muted-foreground">{t("following.body")}</p>
          </div>
        </div>
        {items && items.length > 0 && (
          <Link
            to="/forum"
            search={{ feed: "following" }}
            onClick={() => trackEvent("discover_following_clicked", { destination: "feed" })}
            className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-primary hover:underline"
          >
            {t("following.all")} <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        )}
      </div>

      {failed ? (
        <p className="py-2 text-sm text-muted-foreground">{t("following.error")}</p>
      ) : items === null ? (
        <div className="space-y-2" aria-busy="true">
          {[0, 1].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-lg bg-muted/50 p-3 text-sm">
          <p className="text-muted-foreground">{t("following.empty")}</p>
          <Link
            to="/leaderboards"
            onClick={() =>
              trackEvent("discover_following_clicked", { destination: "leaderboards" })
            }
            className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
          >
            {t("following.find")} <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {items.map((p) => {
            const teams = { home: p.fixture?.home ?? "", away: p.fixture?.away ?? "" };
            return (
              <li key={p.id}>
                <Link
                  to="/match/$fixtureId"
                  params={{ fixtureId: p.fixture_id }}
                  onClick={() => trackEvent("discover_following_clicked", { destination: "match" })}
                  className="flex items-center gap-3 py-3 hover:text-primary"
                >
                  <UserAvatar
                    username={p.username ?? "?"}
                    url={null}
                    alt=""
                    className="size-9 shrink-0 text-xs"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 truncate text-sm font-semibold">
                      @{p.username}
                      {p.is_ai_participant && <ProBadge aiParticipant />}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {t("following.pick", {
                        pick: selectionLabel(tm, p, teams),
                        match: `${teams.home} v ${teams.away}`,
                      })}
                    </span>
                  </span>
                  <span className="shrink-0 text-[10px] text-muted-foreground tnum">
                    {formatDateTime(new Date(p.created_at))}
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
