import { useCallback, useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { BellOff } from "lucide-react";
import { useTranslation } from "react-i18next";

import { UserAvatar } from "@/components/user-avatar";
import { DM_CHANGED_EVENT, fetchThreads, previewText, type DmThread } from "@/lib/direct-messages";
import { formatDate } from "@/lib/format";

/** The member's conversations, newest first. Unread ones carry a green dot. */
export function ConversationList() {
  const { t } = useTranslation("messages");
  const [threads, setThreads] = useState<DmThread[] | null>(null);

  const load = useCallback(() => {
    fetchThreads()
      .then(setThreads)
      .catch(() => setThreads([]));
  }, []);

  useEffect(() => {
    load();
    window.addEventListener(DM_CHANGED_EVENT, load);
    return () => window.removeEventListener(DM_CHANGED_EVENT, load);
  }, [load]);

  if (threads === null) {
    return (
      <div className="grid gap-3" aria-busy="true" aria-label={t("list.loading")}>
        {[0, 1, 2].map((i) => (
          <div key={i} className="puntr-shimmer h-16 rounded-xl" />
        ))}
      </div>
    );
  }
  if (threads.length === 0) {
    return <p className="card-surface p-5 text-sm text-muted-foreground">{t("list.empty")}</p>;
  }
  return (
    <ul className="grid gap-3">
      {threads.map((th) => (
        <li key={th.thread_id}>
          <Link
            to="/messages/$threadId"
            params={{ threadId: th.thread_id }}
            className="card-surface flex min-h-16 items-center gap-3 p-3 transition hover:bg-muted/40"
          >
            <UserAvatar
              username={th.other_username}
              url={th.other_avatar_url}
              alt=""
              className="size-11 rounded-full"
            />
            <span className="min-w-0 flex-1">
              <span className="flex items-center justify-between gap-2">
                <span className="truncate font-semibold">{th.other_username}</span>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {formatDate(th.last_at)}
                </span>
              </span>
              <span
                className={`block truncate text-sm ${th.unread ? "font-semibold text-foreground" : "text-muted-foreground"}`}
              >
                {previewText(th.last_body, th.last_from_me, t("list.you"))}
              </span>
            </span>
            {th.muted && (
              <BellOff
                className="size-4 shrink-0 text-muted-foreground"
                aria-label={t("list.muted")}
              />
            )}
            {th.unread && (
              <span
                className="size-3 shrink-0 rounded-full bg-primary"
                role="img"
                aria-label={t("list.unread")}
              />
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}
