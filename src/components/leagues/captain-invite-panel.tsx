import { useCallback, useEffect, useState } from "react";
import { Send } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  INVITATIONS_CHANGED_EVENT,
  cancelInvitation,
  fetchInvitable,
  fetchSentInvitations,
  invitationErrorCode,
  inviteToLeague,
  type Invitable,
  type SentInvitation,
} from "@/lib/invitations";

/**
 * Captain-only panel on a private Mini-League: invite members you follow. The invitee accepts or declines in their
 * Invitations tab; accepting uses the same join checks as the invite link (18+, slots, league size).
 */
export function CaptainInvitePanel({
  leagueId,
  leagueName,
}: {
  leagueId: string;
  leagueName: string;
}) {
  const { t } = useTranslation("leagues");
  const [people, setPeople] = useState<Invitable[] | null>(null);
  const [sent, setSent] = useState<SentInvitation[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(() => {
    fetchInvitable(leagueId)
      .then(setPeople)
      .catch(() => setPeople([]));
    fetchSentInvitations(leagueId)
      .then(setSent)
      .catch(() => setSent([]));
  }, [leagueId]);

  useEffect(() => {
    load();
    window.addEventListener(INVITATIONS_CHANGED_EVENT, load);
    return () => window.removeEventListener(INVITATIONS_CHANGED_EVENT, load);
  }, [load]);

  async function invite(p: Invitable) {
    setBusyId(p.user_id);
    try {
      await inviteToLeague(leagueId, p.user_id);
      toast.success(t("invitations.sent", { username: p.username }));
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

  async function cancel(id: string) {
    setBusyId(id);
    try {
      await cancelInvitation(id);
    } catch {
      toast.error(t("invitations.error.generic"));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="card-surface mb-6 p-5" aria-labelledby="captain-invite-title">
      <h2 id="captain-invite-title" className="text-base">
        {t("invitations.captain.title")}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {t("invitations.captain.lead", { league: leagueName })}
      </p>
      {people === null ? (
        <div className="mt-3 h-12 animate-pulse rounded-xl bg-muted" />
      ) : people.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">{t("invitations.captain.empty")}</p>
      ) : (
        <ul className="mt-3 grid max-h-64 gap-2 overflow-y-auto">
          {people.map((p) => (
            <li
              key={p.user_id}
              className="flex items-center justify-between gap-3 rounded-xl border border-border p-2"
            >
              <span className="flex items-center gap-2 text-sm font-semibold">
                <Avatar className="size-8">
                  {p.avatar_url ? <AvatarImage src={p.avatar_url} alt="" /> : null}
                  <AvatarFallback>{p.username.slice(0, 2).toUpperCase()}</AvatarFallback>
                </Avatar>
                @{p.username}
              </span>
              <Button
                size="sm"
                variant="outline"
                disabled={busyId === p.user_id}
                onClick={() => void invite(p)}
              >
                <Send className="mr-1 size-4" aria-hidden />
                {t("invitations.captain.invite")}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {sent.some((i) => i.status === "pending") && (
        <div className="mt-4">
          <h3 className="text-sm font-semibold">{t("invitations.captain.pending")}</h3>
          <ul className="mt-2 grid gap-1.5">
            {sent
              .filter((i) => i.status === "pending")
              .map((i) => (
                <li
                  key={i.id}
                  className="flex items-center justify-between gap-3 text-sm text-muted-foreground"
                >
                  @{i.invitee_username}
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={busyId === i.id}
                    onClick={() => void cancel(i.id)}
                  >
                    {t("invitations.captain.cancel")}
                  </Button>
                </li>
              ))}
          </ul>
        </div>
      )}
    </section>
  );
}
