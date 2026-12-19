import { useCallback, useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Check, UserPlus, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { useSession } from "@/components/session";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  INVITATIONS_CHANGED_EVENT,
  acceptFollowRequest,
  declineFollowRequest,
  fetchFollowRequests,
  fetchMyLeagueInvitations,
  invitationErrorCode,
  respondToInvitation,
  type FollowRequest,
  type LeagueInvitation,
} from "@/lib/invitations";
import { FOLLOWS_CHANGED_EVENT } from "@/lib/member-follows";

function Person({ name, avatar }: { name: string; avatar: string | null }) {
  return (
    <Avatar className="size-9">
      {avatar ? <AvatarImage src={avatar} alt="" /> : null}
      <AvatarFallback>{name.slice(0, 2).toUpperCase()}</AvatarFallback>
    </Avatar>
  );
}

/**
 * Invitations tab on the Mini-Leagues page (anchor #invitations): league invitations from captains the member is
 * followed by, and follow requests when the member approves followers first. Free to play: no entry fee, no money.
 */
export function InvitationsPanel() {
  const { t } = useTranslation("leagues");
  const { user } = useSession();
  const [leagues, setLeagues] = useState<LeagueInvitation[] | null>(null);
  const [requests, setRequests] = useState<FollowRequest[] | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [tab, setTab] = useState<"leagues" | "followers">("leagues");

  const load = useCallback(() => {
    fetchMyLeagueInvitations()
      .then(setLeagues)
      .catch(() => setLeagues([]));
    fetchFollowRequests()
      .then(setRequests)
      .catch(() => setRequests([]));
  }, []);

  useEffect(() => {
    load();
    window.addEventListener(INVITATIONS_CHANGED_EVENT, load);
    window.addEventListener(FOLLOWS_CHANGED_EVENT, load);
    return () => {
      window.removeEventListener(INVITATIONS_CHANGED_EVENT, load);
      window.removeEventListener(FOLLOWS_CHANGED_EVENT, load);
    };
  }, [load]);

  if (!user) return null;
  const total = (leagues?.length ?? 0) + (requests?.length ?? 0);

  async function answerLeague(inv: LeagueInvitation, accept: boolean) {
    setBusyId(inv.id);
    try {
      await respondToInvitation(inv.id, accept);
      toast.success(
        accept ? t("invitations.joined", { league: inv.league_name }) : t("invitations.declined"),
      );
    } catch (error) {
      toast.error(
        t(
          `invitations.error.${invitationErrorCode(error instanceof Error ? error.message : undefined)}`,
        ),
      );
    } finally {
      setBusyId(null);
    }
  }

  async function answerRequest(req: FollowRequest, accept: boolean) {
    if (!user) return;
    setBusyId(req.follower_id);
    try {
      if (accept) await acceptFollowRequest(req.follower_id, user.id);
      else await declineFollowRequest(req.follower_id, user.id);
      toast.success(
        accept
          ? t("invitations.accepted", { username: req.username })
          : t("invitations.requestDeclined"),
      );
    } catch {
      toast.error(t("invitations.error.generic"));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section
      id="invitations"
      className="card-surface mb-8 scroll-mt-24 p-5 sm:p-6"
      aria-labelledby="invitations-title"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="invitations-title" className="flex items-center gap-2 text-lg">
          <UserPlus className="size-5 text-primary" aria-hidden />
          {t("invitations.title")}
          {total > 0 && (
            <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-bold text-primary-foreground tnum">
              {total}
            </span>
          )}
        </h2>
        <div className="flex gap-2" role="tablist" aria-label={t("invitations.title")}>
          {(["leagues", "followers"] as const).map((k) => (
            <Button
              key={k}
              size="sm"
              role="tab"
              aria-selected={tab === k}
              variant={tab === k ? "default" : "outline"}
              onClick={() => setTab(k)}
            >
              {t(`invitations.tab.${k}`, {
                count: k === "leagues" ? (leagues?.length ?? 0) : (requests?.length ?? 0),
              })}
            </Button>
          ))}
        </div>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">{t("invitations.lead")}</p>

      {tab === "leagues" ? (
        leagues === null ? (
          <div className="mt-4 h-16 animate-pulse rounded-xl bg-muted" />
        ) : leagues.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">{t("invitations.emptyLeagues")}</p>
        ) : (
          <ul className="mt-4 grid gap-3">
            {leagues.map((inv) => (
              <li
                key={inv.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-3"
              >
                <span className="flex items-center gap-3">
                  <Person name={inv.inviter_username} avatar={inv.inviter_avatar_url} />
                  <span className="text-sm">
                    <span className="block font-semibold">{inv.league_name}</span>
                    <span className="text-muted-foreground">
                      {t("invitations.from", {
                        username: inv.inviter_username,
                        count: inv.members,
                      })}
                    </span>
                  </span>
                </span>
                <span className="flex gap-2">
                  <Button
                    size="sm"
                    disabled={busyId === inv.id}
                    onClick={() => void answerLeague(inv, true)}
                  >
                    <Check className="mr-1 size-4" aria-hidden />
                    {t("invitations.accept")}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busyId === inv.id}
                    onClick={() => void answerLeague(inv, false)}
                  >
                    <X className="mr-1 size-4" aria-hidden />
                    {t("invitations.decline")}
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        )
      ) : requests === null ? (
        <div className="mt-4 h-16 animate-pulse rounded-xl bg-muted" />
      ) : requests.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">
          {t("invitations.emptyFollowers")}{" "}
          <Link to="/account/privacy" className="font-semibold text-primary hover:underline">
            {t("invitations.settings")}
          </Link>
        </p>
      ) : (
        <ul className="mt-4 grid gap-3">
          {requests.map((r) => (
            <li
              key={r.follower_id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-3"
            >
              <Link
                to="/u/$username"
                params={{ username: r.username }}
                className="flex items-center gap-3 hover:underline"
              >
                <Person name={r.username} avatar={r.avatar_url} />
                <span className="text-sm font-semibold">@{r.username}</span>
              </Link>
              <span className="flex gap-2">
                <Button
                  size="sm"
                  disabled={busyId === r.follower_id}
                  onClick={() => void answerRequest(r, true)}
                >
                  <Check className="mr-1 size-4" aria-hidden />
                  {t("invitations.accept")}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busyId === r.follower_id}
                  onClick={() => void answerRequest(r, false)}
                >
                  <X className="mr-1 size-4" aria-hidden />
                  {t("invitations.decline")}
                </Button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
