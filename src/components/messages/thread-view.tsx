import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  Ban,
  BellOff,
  BellRing,
  EyeOff,
  Flag,
  MoreVertical,
  SendHorizontal,
  Trash2,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { ReportDialog } from "@/components/messages/report-dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Textarea } from "@/components/ui/textarea";
import { UserAvatar } from "@/components/user-avatar";
import {
  DM_CHANGED_EVENT,
  DM_MAX_CHARS,
  DM_PAGE_SIZE,
  DM_POLL_MS,
  blockMember,
  canSendDm,
  charsLeft,
  deleteMessage,
  dropDeleted,
  dmErrorCode,
  fetchLiveMessages,
  fetchMessages,
  fetchThreadInfo,
  hideThread,
  markRead,
  mergeNewest,
  sendDm,
  setMuted,
  type DmMessage,
  type DmThreadInfo,
} from "@/lib/direct-messages";
import { formatDate } from "@/lib/format";

/** One conversation: messages, a composer that only appears when sending can work, and block, mute, hide and report. */
export function ThreadView({
  threadId,
  retentionDays,
}: {
  threadId: string;
  retentionDays: number;
}) {
  const { t } = useTranslation("messages");
  const navigate = useNavigate();
  const [info, setInfo] = useState<DmThreadInfo | null | undefined>(undefined);
  const [messages, setMessages] = useState<DmMessage[] | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [reportId, setReportId] = useState<string | null>(null);
  const [confirmBlock, setConfirmBlock] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const [hasEarlier, setHasEarlier] = useState(false);
  const [loadingEarlier, setLoadingEarlier] = useState(false);
  const shown = useRef<DmMessage[] | null>(null);
  const newestId = useRef<string | null>(null);
  /** Where the top message sat before earlier ones were added above it, so the page does not jump. */
  const keepInPlace = useRef<{ id: string; top: number } | null>(null);

  const show = useCallback((next: DmMessage[]) => {
    shown.current = next;
    setMessages(next);
  }, []);

  const load = useCallback(() => {
    fetchThreadInfo(threadId)
      .then(setInfo)
      .catch(() => setInfo(null));
    fetchMessages(threadId)
      .then((page) => {
        const { messages: next, restarted } = mergeNewest(shown.current, page);
        if (restarted) setHasEarlier(page.length >= DM_PAGE_SIZE);
        show(next);
        const newest = page.at(-1)?.id ?? null;
        if (newest !== newestId.current) {
          newestId.current = newest;
          void markRead(threadId).catch(() => undefined);
        }
        // Earlier messages are not in this page, so ask separately whether any were deleted.
        const oldest = next[0];
        const pageStart = page[0];
        if (oldest && pageStart && oldest.id !== pageStart.id) {
          fetchLiveMessages(threadId, oldest.created_at, pageStart.created_at)
            .then((live) => {
              const now = shown.current ?? [];
              const from = now.findIndex((m) => m.id === oldest.id);
              const to = now.findIndex((m) => m.id === pageStart.id);
              if (from < 0 || to <= from) return;
              const kept = dropDeleted(now.slice(from, to), live);
              if (kept.length < to - from) show([...now.slice(0, from), ...kept, ...now.slice(to)]);
            })
            .catch(() => undefined);
        }
      })
      .catch(() => show(shown.current ?? []));
  }, [threadId, show]);

  useEffect(() => {
    load();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, DM_POLL_MS);
    window.addEventListener(DM_CHANGED_EVENT, load);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener(DM_CHANGED_EVENT, load);
    };
  }, [load]);

  const newestShown = messages?.at(-1)?.id;
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [newestShown]);

  useLayoutEffect(() => {
    const anchor = keepInPlace.current;
    if (!anchor) return;
    keepInPlace.current = null;
    const top = document.getElementById(`dm-${anchor.id}`)?.getBoundingClientRect().top;
    if (top !== undefined) window.scrollBy({ top: top - anchor.top, behavior: "instant" });
  }, [messages]);

  const errorText = (error: unknown) =>
    t(`error.${dmErrorCode(error instanceof Error ? error.message : undefined)}`);

  async function loadEarlier() {
    const first = shown.current?.[0];
    if (!first || loadingEarlier) return;
    setLoadingEarlier(true);
    try {
      const page = await fetchMessages(threadId, first.created_at);
      const have = new Set(shown.current?.map((m) => m.id));
      const top = document.getElementById(`dm-${first.id}`)?.getBoundingClientRect().top;
      if (top !== undefined) keepInPlace.current = { id: first.id, top };
      setHasEarlier(page.length >= DM_PAGE_SIZE);
      show([...page.filter((m) => !have.has(m.id)), ...(shown.current ?? [])]);
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setLoadingEarlier(false);
    }
  }

  async function send() {
    if (!info || busy || !text.trim()) return;
    setBusy(true);
    try {
      await sendDm(info.other_id, text);
      setText("");
      load();
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  async function toggleMute() {
    if (!info) return;
    try {
      await setMuted(threadId, !info.muted);
      toast.success(info.muted ? t("thread.unmuted") : t("thread.muted"));
      load();
    } catch (error) {
      toast.error(errorText(error));
    }
  }

  async function hide() {
    try {
      await hideThread(threadId);
      toast.success(t("thread.hidden"));
      void navigate({ to: "/messages" });
    } catch (error) {
      toast.error(errorText(error));
    }
  }

  async function block() {
    if (!info) return;
    try {
      await blockMember(info.other_id);
      toast.success(t("thread.blocked", { username: info.other_username }));
      void navigate({ to: "/messages" });
    } catch (error) {
      toast.error(errorText(error));
    }
  }

  async function remove(id: string) {
    try {
      await deleteMessage(id);
      show((shown.current ?? []).filter((m) => m.id !== id));
      toast.success(t("thread.messageDeleted"));
      load();
    } catch (error) {
      toast.error(errorText(error));
    }
  }

  if (info === undefined) {
    return (
      <div
        className="puntr-shimmer h-64 rounded-2xl"
        aria-busy="true"
        aria-label={t("thread.loading")}
      />
    );
  }
  if (info === null) {
    return (
      <div className="card-surface p-5">
        <p className="text-sm text-muted-foreground">{t("thread.notFound")}</p>
        <Button asChild variant="outline" className="mt-4 min-h-11 rounded-full">
          <Link to="/messages">{t("thread.back")}</Link>
        </Button>
      </div>
    );
  }

  const canSend = canSendDm(info.status);
  return (
    <div className="card-surface flex min-h-[28rem] flex-col overflow-hidden rounded-2xl">
      <header className="flex items-center gap-3 border-b border-border p-3">
        <Button asChild variant="ghost" size="icon" className="size-11 rounded-full">
          <Link to="/messages" aria-label={t("thread.back")}>
            <ArrowLeft className="size-5" aria-hidden />
          </Link>
        </Button>
        <Link
          to="/u/$username"
          params={{ username: info.other_username }}
          className="flex min-w-0 flex-1 items-center gap-3"
        >
          <UserAvatar
            username={info.other_username}
            url={info.other_avatar_url}
            alt=""
            className="size-10 rounded-full"
          />
          <span className="truncate font-semibold">{info.other_username}</span>
        </Link>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="size-11 rounded-full"
              aria-label={t("thread.menu")}
            >
              <MoreVertical className="size-5" aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="rounded-xl">
            <DropdownMenuItem className="min-h-11" onSelect={() => void toggleMute()}>
              {info.muted ? (
                <BellRing className="mr-2 size-4" aria-hidden />
              ) : (
                <BellOff className="mr-2 size-4" aria-hidden />
              )}
              {info.muted ? t("thread.unmute") : t("thread.mute")}
            </DropdownMenuItem>
            <DropdownMenuItem className="min-h-11" onSelect={() => void hide()}>
              <EyeOff className="mr-2 size-4" aria-hidden />
              {t("thread.hide")}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="min-h-11 text-destructive"
              onSelect={() => setConfirmBlock(true)}
            >
              <Ban className="mr-2 size-4" aria-hidden />
              {t("thread.block", { username: info.other_username })}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      <div className="flex-1 space-y-2 overflow-y-auto p-3 sm:p-4" aria-live="polite">
        {hasEarlier && (
          <div className="flex justify-center pb-2">
            <Button
              variant="outline"
              className="min-h-11 rounded-full"
              disabled={loadingEarlier}
              onClick={() => void loadEarlier()}
            >
              {loadingEarlier ? t("thread.loading") : t("thread.olderLoad")}
            </Button>
          </div>
        )}
        {messages === null ? (
          <div className="puntr-shimmer h-24 rounded-xl" />
        ) : messages.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">{t("thread.empty")}</p>
        ) : (
          messages.map((m) => (
            <div
              id={`dm-${m.id}`}
              key={m.id}
              className={`flex ${m.mine ? "justify-end" : "justify-start"}`}
            >
              <div className="flex max-w-[85%] items-end gap-1">
                <div
                  className={`rounded-2xl px-3.5 py-2 text-sm leading-relaxed ${
                    m.mine ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"
                  }`}
                >
                  <p className="whitespace-pre-wrap break-words">{m.body}</p>
                  <p
                    className={`mt-1 text-xs ${m.mine ? "text-primary-foreground/75" : "text-muted-foreground"}`}
                  >
                    {formatDate(m.created_at)}
                  </p>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-9 shrink-0 rounded-full"
                      aria-label={t("thread.menu")}
                    >
                      <MoreVertical className="size-4" aria-hidden />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align={m.mine ? "end" : "start"} className="rounded-xl">
                    {m.mine ? (
                      <DropdownMenuItem className="min-h-11" onSelect={() => void remove(m.id)}>
                        <Trash2 className="mr-2 size-4" aria-hidden />
                        {t("thread.delete")}
                      </DropdownMenuItem>
                    ) : (
                      <DropdownMenuItem className="min-h-11" onSelect={() => setReportId(m.id)}>
                        <Flag className="mr-2 size-4" aria-hidden />
                        {t("thread.report")}
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          ))
        )}
        <div ref={endRef} />
      </div>

      {canSend ? (
        <form
          className="border-t border-border p-3"
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
        >
          <div className="flex items-end gap-2">
            <Textarea
              value={text}
              maxLength={DM_MAX_CHARS}
              rows={2}
              onChange={(e) => setText(e.target.value)}
              placeholder={t("thread.placeholder")}
              aria-label={t("thread.placeholder")}
              className="min-h-11 flex-1 resize-none rounded-xl"
            />
            <Button
              type="submit"
              className="size-11 shrink-0 rounded-full p-0"
              disabled={busy || !text.trim()}
              aria-label={busy ? t("thread.sending") : t("thread.send")}
            >
              <SendHorizontal className="size-5" aria-hidden />
            </Button>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            {t("thread.charsLeft", { count: charsLeft(text) })} ·{" "}
            {t("thread.rules", { days: retentionDays })}
          </p>
        </form>
      ) : (
        <div className="border-t border-border p-4 text-sm text-muted-foreground">
          {t(`thread.readOnly.${info.status}`)}
          {info.status === "my_setting_off" && (
            <Button asChild className="mt-3 block min-h-11 w-fit rounded-full">
              <Link to="/account/privacy">{t("optIn.cta")}</Link>
            </Button>
          )}
        </div>
      )}

      <ReportDialog messageId={reportId} onClose={() => setReportId(null)} />
      <AlertDialog open={confirmBlock} onOpenChange={setConfirmBlock}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("thread.blockConfirmTitle", { username: info.other_username })}
            </AlertDialogTitle>
            <AlertDialogDescription>{t("thread.blockConfirmBody")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-11 rounded-full">
              {t("thread.cancel")}
            </AlertDialogCancel>
            <AlertDialogAction className="min-h-11 rounded-full" onClick={() => void block()}>
              {t("thread.confirmBlock")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
