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

import { MessageSheet, SheetAction } from "@/components/messages/message-sheet";
import { ReportDialog } from "@/components/messages/report-dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { UserAvatar } from "@/components/user-avatar";
import {
  DM_CHANGED_EVENT,
  chatTime,
  DM_MAX_CHARS,
  DM_PAGE_SIZE,
  DM_POLL_MS,
  blockMember,
  canSendDm,
  charsLeft,
  deleteMessage,
  dmErrorCode,
  dropDeleted,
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
import { formatDayMonth, saDayKey } from "@/lib/format";
import { cn } from "@/lib/utils";

/** The counter only appears when it starts to matter. */
const COUNTER_FROM = 200;

/** One conversation. The message box shows only when sending can work; options live in bottom sheets. */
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
  const [failed, setFailed] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [menu, setMenu] = useState(false);
  const [picked, setPicked] = useState<DmMessage | null>(null);
  const [report, setReport] = useState<DmMessage | null>(null);
  const [confirmBlock, setConfirmBlock] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const lastId = useRef<string | null>(null);
  const [hasEarlier, setHasEarlier] = useState(false);
  const [loadingEarlier, setLoadingEarlier] = useState(false);
  const shown = useRef<DmMessage[] | null>(null);
  /** Where the top message sat before earlier ones were added above it, so the chat does not jump. */
  const keepInPlace = useRef<{ id: string; top: number } | null>(null);

  const show = useCallback((next: DmMessage[]) => {
    shown.current = next;
    setMessages(next);
  }, []);

  const load = useCallback(() => {
    Promise.all([fetchThreadInfo(threadId), fetchMessages(threadId)])
      .then(([i, page]) => {
        const { messages: next, restarted } = mergeNewest(shown.current, page);
        if (restarted) setHasEarlier(page.length >= DM_PAGE_SIZE);
        setInfo(i);
        show(next);
        setFailed(false);
        const newest = page.at(-1)?.id ?? null;
        if (newest && newest !== lastId.current) {
          lastId.current = newest;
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
      // Keep what is on screen when one check fails; say so only when there is nothing to show.
      .catch(() => setFailed(true));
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

  // Scroll the conversation, never the page.
  const newestId = messages?.at(-1)?.id;
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [newestId]);

  useLayoutEffect(() => {
    const anchor = keepInPlace.current;
    const el = scroller.current;
    if (!anchor || !el) return;
    keepInPlace.current = null;
    const top = document.getElementById(`dm-${anchor.id}`)?.getBoundingClientRect().top;
    if (top !== undefined) el.scrollTop += top - anchor.top;
  }, [messages]);

  const errorText = (error: unknown) =>
    t(`error.${dmErrorCode(error instanceof Error ? error.message : undefined)}`);

  /** Runs one action, then its message; every failure shows the reason. */
  async function run(action: () => Promise<unknown>, done?: string, leave = false) {
    try {
      await action();
      if (done) toast.success(done);
      if (leave) void navigate({ to: "/messages" });
    } catch (error) {
      toast.error(errorText(error));
    }
  }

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
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  if (info === undefined && !failed) {
    return (
      <div
        className="puntr-shimmer h-96 rounded-[1.375rem]"
        aria-busy="true"
        aria-label={t("thread.loading")}
      />
    );
  }
  if (!info) {
    return (
      <div className="rounded-[1.375rem] bg-card p-5">
        <p className="text-base text-muted-foreground">
          {info === null ? t("thread.notFound") : t("error.generic")}
        </p>
        <Button asChild variant="outline" className="mt-4 min-h-11 rounded-full">
          <Link to="/messages">{t("thread.back")}</Link>
        </Button>
      </div>
    );
  }

  const name = info.other_username;
  const left = charsLeft(text);
  const days = messages ?? [];
  return (
    <section
      aria-label={t("thread.with", { username: name })}
      className="flex h-[calc(100dvh-7.5rem)] min-h-[26rem] flex-col overflow-hidden rounded-[1.375rem] bg-card lg:h-[calc(100dvh-10rem)]"
    >
      <header className="flex items-center gap-1 border-b border-border p-2">
        <Button asChild variant="ghost" size="icon" className="size-11 rounded-full lg:hidden">
          <Link to="/messages" aria-label={t("thread.back")}>
            <ArrowLeft className="size-5" aria-hidden />
          </Link>
        </Button>
        <Link
          to="/u/$username"
          params={{ username: name }}
          className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-2xl px-2 hover:bg-muted"
        >
          <UserAvatar
            username={name}
            url={info.other_avatar_url}
            alt=""
            className="size-10 shrink-0 rounded-full"
          />
          <h1 className="truncate text-lg font-extrabold tracking-tight">{name}</h1>
          {info.muted && (
            <BellOff
              className="size-4 shrink-0 text-muted-foreground"
              aria-label={t("list.muted")}
            />
          )}
        </Link>
        <Button
          variant="ghost"
          size="icon"
          className="size-11 rounded-full"
          aria-label={t("thread.menu")}
          onClick={() => setMenu(true)}
        >
          <MoreVertical className="size-5" aria-hidden />
        </Button>
      </header>

      <div
        ref={scroller}
        role="log"
        aria-label={t("thread.with", { username: name })}
        tabIndex={0}
        className="flex-1 overflow-y-auto overscroll-contain px-3 py-4 [overflow-anchor:none] sm:px-5"
      >
        {hasEarlier && (
          <div className="flex justify-center pb-2">
            <Button
              variant="outline"
              className="min-h-11 rounded-full px-5"
              disabled={loadingEarlier}
              onClick={() => void loadEarlier()}
            >
              {loadingEarlier ? t("thread.loading") : t("thread.olderLoad")}
            </Button>
          </div>
        )}
        {messages?.length === 0 ? (
          <p className="py-8 text-center text-base text-muted-foreground">{t("thread.empty")}</p>
        ) : (
          <ol className="flex min-h-full flex-col justify-end">
            {days.map((m, i) => {
              const before = days[i - 1];
              const after = days[i + 1];
              const newDay = !before || saDayKey(before.created_at) !== saDayKey(m.created_at);
              const lastInRun =
                !after ||
                after.mine !== m.mine ||
                saDayKey(after.created_at) !== saDayKey(m.created_at);
              return (
                <li key={m.id} className={lastInRun ? "mb-3" : "mb-1"}>
                  {newDay && (
                    <p className="py-3 text-center text-[13px] font-semibold text-muted-foreground">
                      {saDayKey(m.created_at) === saDayKey(new Date())
                        ? t("thread.today")
                        : formatDayMonth(m.created_at)}
                    </p>
                  )}
                  <div
                    id={`dm-${m.id}`}
                    className={cn("flex items-center gap-1", m.mine && "flex-row-reverse")}
                  >
                    <div
                      className={cn(
                        "puntr-rise max-w-[78%] rounded-[1.25rem] px-4 py-2.5 text-base leading-snug",
                        m.mine ? "bg-mint text-mint-ink" : "bg-muted text-foreground",
                        lastInRun && (m.mine ? "rounded-br-[0.375rem]" : "rounded-bl-[0.375rem]"),
                      )}
                    >
                      <p className="whitespace-pre-wrap break-words">{m.body}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPicked(m)}
                      aria-label={t(m.mine ? "thread.optionsMine" : "thread.optionsTheirs")}
                      className="grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground/70 transition-colors hover:bg-muted hover:text-foreground"
                    >
                      <MoreVertical className="size-4" aria-hidden />
                    </button>
                  </div>
                  {lastInRun && (
                    <p
                      className={cn(
                        "mt-1 px-2 text-xs text-muted-foreground tnum",
                        m.mine && "text-right",
                      )}
                    >
                      {chatTime(m.created_at)}
                    </p>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </div>

      {canSendDm(info.status) ? (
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
              rows={1}
              onChange={(e) => setText(e.target.value)}
              placeholder={t("thread.placeholder")}
              aria-label={t("thread.placeholder")}
              aria-describedby="dm-rules"
              className="field-sizing-content max-h-32 min-h-12 flex-1 resize-none rounded-[1.375rem] px-4 py-3 text-base"
            />
            <Button
              type="submit"
              className="size-12 shrink-0 rounded-full p-0"
              disabled={busy || !text.trim()}
              aria-label={busy ? t("thread.sending") : t("thread.send")}
            >
              <SendHorizontal className="size-5" aria-hidden />
            </Button>
          </div>
          <p id="dm-rules" className="mt-2 px-1 text-xs leading-relaxed text-muted-foreground">
            {left <= COUNTER_FROM && (
              <span className="font-semibold text-foreground tnum">
                {t("thread.charsLeft", { count: left })}.{" "}
              </span>
            )}
            {t("thread.rules", { days: retentionDays })}
          </p>
        </form>
      ) : (
        <div className="border-t border-border p-4 text-sm leading-relaxed text-muted-foreground">
          <p>{t(`thread.readOnly.${info.status}`)}</p>
          {info.status === "my_setting_off" && (
            <Button asChild className="mt-3 min-h-11 rounded-full px-5">
              <Link to="/account/privacy" hash="messages">
                {t("optIn.cta")}
              </Link>
            </Button>
          )}
        </div>
      )}

      <MessageSheet open={menu} onClose={() => setMenu(false)} title={name}>
        <SheetAction
          Icon={info.muted ? BellRing : BellOff}
          label={info.muted ? t("thread.unmute") : t("thread.mute")}
          onSelect={() => {
            setMenu(false);
            void run(
              () => setMuted(threadId, !info.muted),
              info.muted ? t("thread.unmuted") : t("thread.muted"),
            );
          }}
        />
        <SheetAction
          Icon={EyeOff}
          label={t("thread.hide")}
          onSelect={() => {
            setMenu(false);
            void run(() => hideThread(threadId), t("thread.hidden"), true);
          }}
        />
        <SheetAction
          Icon={Ban}
          danger
          label={t("thread.block", { username: name })}
          onSelect={() => {
            setMenu(false);
            setConfirmBlock(true);
          }}
        />
      </MessageSheet>

      <MessageSheet
        open={picked !== null}
        onClose={() => setPicked(null)}
        title={t(picked?.mine ? "thread.optionsMine" : "thread.optionsTheirs")}
      >
        {picked && (
          <>
            <p className="mb-2 line-clamp-3 break-words rounded-2xl bg-muted px-4 py-3 text-[15px] leading-snug">
              {picked.body}
            </p>
            {picked.mine ? (
              <SheetAction
                Icon={Trash2}
                danger
                label={t("thread.delete")}
                onSelect={() => {
                  const id = picked.id;
                  setPicked(null);
                  void run(async () => {
                    await deleteMessage(id);
                    show((shown.current ?? []).filter((m) => m.id !== id));
                  }, t("thread.messageDeleted"));
                }}
              />
            ) : (
              <SheetAction
                Icon={Flag}
                label={t("thread.report")}
                onSelect={() => {
                  setReport(picked);
                  setPicked(null);
                }}
              />
            )}
          </>
        )}
      </MessageSheet>

      <MessageSheet
        open={confirmBlock}
        onClose={() => setConfirmBlock(false)}
        title={t("thread.blockConfirmTitle", { username: name })}
        lead={t("thread.blockConfirmBody")}
      >
        <Button
          variant="destructive"
          className="min-h-13 w-full rounded-2xl text-base font-bold"
          onClick={() => {
            setConfirmBlock(false);
            void run(
              () => blockMember(info.other_id),
              t("thread.blocked", { username: name }),
              true,
            );
          }}
        >
          {t("thread.confirmBlock")}
        </Button>
        <Button
          variant="ghost"
          className="mt-2 min-h-11 w-full rounded-2xl"
          onClick={() => setConfirmBlock(false)}
        >
          {t("thread.cancel")}
        </Button>
      </MessageSheet>

      <ReportDialog message={report} onClose={() => setReport(null)} />
    </section>
  );
}
