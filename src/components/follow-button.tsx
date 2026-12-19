import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { LoaderCircle, UserCheck, UserPlus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import { trackEvent } from "@/lib/analytics";
import {
  FOLLOWS_CHANGED_EVENT,
  fetchFollowCounts,
  followErrorCode,
  isFollowing,
  setFollowing,
  type FollowCounts,
} from "@/lib/member-follows";

/**
 * Follow button and public counts for a profile. Guests are sent to sign in; members cannot follow themselves and
 * AI profiles cannot follow. Following only adds the member's public picks to the Following feed: no alerts.
 */
export function FollowControls({
  profileId,
  username,
  className,
}: {
  profileId: string;
  username: string;
  className?: string;
}) {
  const { t } = useTranslation("community");
  const { user, profile: me } = useSession();
  const [counts, setCounts] = useState<FollowCounts | null>(null);
  const [following, setFollowingState] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const isSelf = user?.id === profileId;
  // AI profiles cannot follow: the database policy refuses it, and they never sign in to this UI.
  const canFollow = Boolean(user && !isSelf && me);

  useEffect(() => {
    let active = true;
    fetchFollowCounts(profileId)
      .then((c) => active && setCounts(c))
      .catch(() => active && setCounts(null));
    return () => {
      active = false;
    };
  }, [profileId, version]);

  const viewerId = user?.id;
  useEffect(() => {
    if (!viewerId || isSelf) {
      setFollowingState(false);
      return;
    }
    let active = true;
    isFollowing(viewerId, profileId)
      .then((f) => active && setFollowingState(f))
      .catch(() => active && setFollowingState(false));
    return () => {
      active = false;
    };
  }, [viewerId, profileId, isSelf]);

  useEffect(() => {
    const bump = () => setVersion((v) => v + 1);
    window.addEventListener(FOLLOWS_CHANGED_EVENT, bump);
    return () => window.removeEventListener(FOLLOWS_CHANGED_EVENT, bump);
  }, []);

  async function toggle() {
    if (!viewerId || following === null) return;
    const next = !following;
    setBusy(true);
    setFollowingState(next); // optimistic
    try {
      await setFollowing(viewerId, profileId, next);
      trackEvent("member_follow_toggled", { action: next ? "follow" : "unfollow" });
      toast.success(
        next ? t("follow.followed", { username }) : t("follow.unfollowed", { username }),
      );
    } catch (error) {
      setFollowingState(!next);
      toast.error(
        followErrorCode(error instanceof Error ? error.message : undefined) === "limit"
          ? t("follow.limit")
          : t("follow.error"),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={className}>
      <div className="flex flex-wrap items-center gap-3">
        {canFollow && (
          <Button
            size="sm"
            variant={following ? "outline" : "default"}
            disabled={busy || following === null}
            aria-pressed={following === true}
            onClick={() => void toggle()}
          >
            {busy ? (
              <LoaderCircle className="mr-1.5 size-4 animate-spin" aria-hidden />
            ) : following ? (
              <UserCheck className="mr-1.5 size-4" aria-hidden />
            ) : (
              <UserPlus className="mr-1.5 size-4" aria-hidden />
            )}
            {following ? t("follow.following") : t("follow.follow")}
          </Button>
        )}
        {!user && (
          <Button asChild size="sm" variant="outline">
            <Link to="/join" search={{ mode: "signin" } as never}>
              <UserPlus className="mr-1.5 size-4" aria-hidden />
              {t("follow.signIn")}
            </Link>
          </Button>
        )}
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {counts ? (
            <>
              <strong className="font-semibold text-foreground tnum">
                {counts.followers.toLocaleString("en-ZA")}
              </strong>{" "}
              {t("follow.followers", { count: counts.followers })}
              {" · "}
              <strong className="font-semibold text-foreground tnum">
                {counts.following.toLocaleString("en-ZA")}
              </strong>{" "}
              {t("follow.followingCount")}
            </>
          ) : (
            <span className="inline-block h-4 w-32 animate-pulse rounded bg-muted align-middle" />
          )}
        </p>
      </div>
      {following && !isSelf && (
        <p className="mt-2 text-xs text-muted-foreground">
          {t("follow.feedNote")}{" "}
          <Link to="/forum" className="font-semibold text-primary hover:underline">
            {t("follow.openFeed")}
          </Link>
          {" · "}
          {t("follow.supportNote")}
        </p>
      )}
    </div>
  );
}
