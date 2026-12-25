import { Check, Share2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { FollowControls } from "@/components/follow-button";
import { MessageMemberButton } from "@/components/messages/message-member-button";
import { ProBadge } from "@/components/pro-badge";
import { ProfileBadges } from "@/components/profile/profile-badges";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/user-avatar";
import { type ProfileBadge } from "@/lib/community-badges";
import { formatDate } from "@/lib/format";

export interface ProfileHeroProps {
  profileId: string;
  username: string;
  avatarUrl: string | null;
  foundingNumber: number | null;
  createdAt: string | null;
  isPro: boolean;
  isAi: boolean;
  badges?: ProfileBadge[];
}

/** The top of a member's page: ink banner with a slow green glow, avatar, name, tags, share and follow. */
export function ProfileHero(props: ProfileHeroProps) {
  const { t } = useTranslation("account");
  const [copied, setCopied] = useState(false);

  async function share() {
    const url = `https://puntr.co.za/u/${props.username}`;
    try {
      if (navigator.share) await navigator.share({ title: `${props.username} | Puntr`, url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      /* the member closed the share sheet */
    }
  }

  return (
    <section className="card-surface puntr-rise overflow-hidden rounded-2xl">
      <div className="relative h-24 bg-ink sm:h-28" aria-hidden="true">
        <div className="absolute -left-10 top-1/2 size-48 -translate-y-1/2 rounded-full bg-primary/40 blur-3xl motion-safe:animate-pulse" />
        <div className="absolute -right-6 -top-10 size-40 rounded-full bg-primary/25 blur-3xl" />
      </div>
      <div className="px-4 pb-5 sm:px-6">
        <div className="-mt-10 flex items-end justify-between gap-3 sm:-mt-12">
          <UserAvatar
            username={props.username}
            url={props.avatarUrl}
            alt={t("avatar.alt", { username: props.username })}
            className="puntr-pop size-20 rounded-full text-2xl ring-4 ring-background sm:size-24"
          />
          <Button variant="outline" size="sm" className="rounded-xl" onClick={() => void share()}>
            {copied ? <Check className="size-4" aria-hidden /> : <Share2 className="size-4" aria-hidden />}
            {copied ? t("record.profile.shareCopied") : t("record.profile.share")}
          </Button>
        </div>
        <h1 className="mt-3 break-words text-2xl sm:text-3xl">{props.username}</h1>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
          <span>
            {props.foundingNumber
              ? t("record.founding", { number: props.foundingNumber })
              : t("record.member")}
          </span>
          {props.isPro && !props.isAi && <ProBadge />}
          {props.isAi && <ProBadge aiParticipant />}
          {props.createdAt && <span>· {t("record.joined", { date: formatDate(props.createdAt) })}</span>}
        </p>
        <ProfileBadges badges={props.badges ?? []} className="mt-3" />
        <FollowControls profileId={props.profileId} username={props.username} className="mt-4" />
        {!props.isAi && (
          <div className="mt-3 flex flex-wrap gap-2">
            <MessageMemberButton profileId={props.profileId} username={props.username} />
          </div>
        )}
      </div>
    </section>
  );
}
