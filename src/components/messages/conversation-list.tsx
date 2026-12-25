import { useCallback, useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { BellOff } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/user-avatar";
import {
  DM_CHANGED_EVENT,
  chatTime,
  fetchThreads,
  previewText,
  type DmThread,
} from "@/lib/direct-messages";
import { formatDayMonth, saDayKey } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Today shows the time, older messages show the day. */
const when = (iso: string) =>
  saDayKey(iso) === saDayKey(new Date()) ? chatTime(iso) : formatDayMonth(iso);

/** The member's conversations, newest first. `activeId` marks the open one in the desktop side list. */
export function ConversationList({ activeId }: { activeId?: string }) {
  const { t } = useTranslation("messages");
  const [threads, setThreads] = useState<DmThread[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    fetchThreads()
      .then((rows) => {
        setThreads(rows);
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }, []);

  useEffect(() => {
    load();
    window.addEventListener(DM_CHANGED_EVENT, load);
    return () => window.removeEventListener(DM_CHANGED_EVENT, load);
  }, [load]);

  return (
    <section className="rounded-[1.375rem] bg-card p-2" aria-labelledby="conversations-title">
      <h2 id="conversations-title" className="px-3 pb-1 pt-3 text-xl">
        {t("list.title")}
      </h2>
      {failed && threads === null ? (
        <div className="p-3">
          <p className="text-sm text-muted-foreground">{t("error.generic")}</p>
          <Button variant="outline" className="mt-3 min-h-11 rounded-full" onClick={load}>
            {t("list.retry")}
          </Button>
        </div>
      ) : threads === null ? (
        <div className="grid gap-2 p-2" aria-busy="true" aria-label={t("list.loading")}>
          {[0, 1, 2].map((i) => (
            <div key={i} className="puntr-shimmer h-16 rounded-2xl" />
          ))}
        </div>
      ) : threads.length === 0 ? (
        <div className="p-3 pb-4">
          <p className="max-w-md text-base leading-relaxed text-muted-foreground">
            {t("list.empty")}
          </p>
          <Button asChild className="mt-4 min-h-11 rounded-full px-5">
            <Link to="/leagues">{t("list.emptyCta")}</Link>
          </Button>
        </div>
      ) : (
        <ul>
          {threads.map((th, i) => (
            <li key={th.thread_id} className="puntr-rise" style={{ animationDelay: `${i * 50}ms` }}>
              <Link
                to="/messages/$threadId"
                params={{ threadId: th.thread_id }}
                aria-current={th.thread_id === activeId ? "page" : undefined}
                className={cn(
                  "flex min-h-[4.5rem] items-center gap-3 rounded-2xl p-3 transition-colors",
                  th.thread_id === activeId ? "bg-primary-soft" : "hover:bg-muted",
                )}
              >
                <UserAvatar
                  username={th.other_username}
                  url={th.other_avatar_url}
                  alt=""
                  className="size-12 shrink-0 rounded-full"
                />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-3">
                    <span
                      className={cn(
                        "truncate text-base",
                        th.unread ? "font-extrabold" : "font-semibold",
                      )}
                    >
                      {th.other_username}
                    </span>
                    <span
                      className={cn(
                        "shrink-0 text-[13px] tnum",
                        th.unread ? "font-bold text-primary" : "text-muted-foreground",
                      )}
                    >
                      {when(th.last_at)}
                    </span>
                  </span>
                  <span className="mt-0.5 flex items-center gap-2">
                    <span
                      className={cn(
                        "min-w-0 flex-1 truncate text-sm",
                        th.unread ? "font-semibold text-foreground" : "text-muted-foreground",
                      )}
                    >
                      {previewText(th.last_body, th.last_from_me, t("list.you"))}
                    </span>
                    {th.muted && (
                      <BellOff
                        className="size-4 shrink-0 text-muted-foreground"
                        aria-label={t("list.muted")}
                      />
                    )}
                    {th.unread && (
                      <span className="shrink-0 rounded-full bg-primary px-2 py-0.5 text-xs font-bold text-primary-foreground">
                        {t("list.unread")}
                      </span>
                    )}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
