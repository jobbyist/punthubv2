import { AnimatePresence, motion } from "motion/react";
import {
  ArrowUp,
  BarChart3,
  CalendarClock,
  Database,
  ExternalLink,
  Newspaper,
  RefreshCw,
  ShieldCheck,
  Table2,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";

import { PuntAiFeedback } from "@/components/punt-ai-feedback";
import { PuntAiLogo, PuntAiMark } from "@/components/punt-ai-logo";
import { PuntAiRatingReply } from "@/components/punt-ai-rating-reply";
import { PuntAiText } from "@/components/punt-ai-text";
import { RgNotice } from "@/components/rg-notice";
import { useSession } from "@/components/session";
import { openPuntAi, PUNT_AI_OPEN_EVENT, type PuntAiOpenDetail } from "@/lib/punt-ai-events";
import { PUNT_AI_VERSION } from "@/lib/punt-ai.logic";
import {
  acceptPuntAiNotice,
  deletePuntAiHistory,
  getPuntAiHome,
  getPuntAiStatus,
  ratePuntAi,
  trackPuntAiInsight,
  trackPuntAiUpgradeClick,
} from "@/lib/punt-ai-member.functions";
import type { InsightPrompt, PuntAiPrompt } from "@/lib/punt-ai-prompts";
import { askPuntAi, type PuntAiStreamEvent } from "@/lib/punt-ai.functions";

type Home = Awaited<ReturnType<typeof getPuntAiHome>>;
type AiSource = { title: string; url: string; domain?: string };
type Msg = {
  role: "user" | "ai";
  text: string;
  sources?: AiSource[];
  mode?: "internal" | "live_web";
  notice?: string | undefined;
  creditsCharged?: number;
  usageId?: string | undefined;
  rating?: 1 | -1;
  upgrade?: boolean;
  /** A "your numbers" card worked out by Puntr, not an AI answer. */
  own?: boolean;
  question?: string;
  followups?: string[];
  fresh?: boolean;
};

const NOTCH_KEY = "puntr:punt-ai:notch-dismissed";
const historyKey = (userId: string) => `puntr:punt-ai:history:${userId}`;
const MAX_STORED = 60;
/** The check-in appears after the second answer, then every fourth, and not twice in three days. */
const FEEDBACK_KEY = "puntr:punt-ai:feedback";
const FEEDBACK_FIRST = 2;
const FEEDBACK_EVERY = 4;
const FEEDBACK_QUIET_MS = 3 * 86_400_000;

function readStore(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}
function writeStore(key: string, value: string | null) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Storage can be blocked; the chat then lasts only for this page.
  }
}

const PROMPT_ICON = {
  myPickMatch: CalendarClock,
  teamMatch: CalendarClock,
  teamNews: Newspaper,
  teamTable: Table2,
  popularMatch: CalendarClock,
  nextMatch: CalendarClock,
  howLock: ShieldCheck,
  form: BarChart3,
  markets: BarChart3,
  openPicks: Database,
} as const;

/** A "your numbers" card as text. Worked out from the member's own record; no AI is involved. */
function insightText(prompt: InsightPrompt, t: TFunction<"punt-ai">): string {
  if (prompt.key === "form") return t("insight.form", { ...prompt.data });
  if (prompt.key === "markets")
    return [
      t("insight.marketsTitle"),
      ...prompt.data.map((row) =>
        t("insight.marketRow", { ...row, market: t(`market.${row.market}`, row.market) }),
      ),
      t("insight.note"),
    ].join("\n");
  const day = new Intl.DateTimeFormat("en-ZA", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Africa/Johannesburg",
  });
  return [
    t("insight.openTitle"),
    ...prompt.data.map((f) => `• ${f.home} vs ${f.away}, ${day.format(new Date(f.kickoffAt))}`),
  ].join("\n");
}

/** Reveals a new answer progressively. The full text is already here, so nothing is lost if it is skipped. */
function Reveal({ text, animate }: { text: string; animate: boolean }) {
  const [length, setLength] = useState(animate ? 0 : text.length);
  useEffect(() => {
    if (length >= text.length) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setLength(text.length);
      return;
    }
    const timer = window.setTimeout(() => setLength((n) => n + 24), 16);
    return () => window.clearTimeout(timer);
  }, [length, text]);
  return (
    <PuntAiText text={text} limit={length >= text.length ? Number.MAX_SAFE_INTEGER : length} />
  );
}

export function PuntAI() {
  const { t, i18n } = useTranslation("punt-ai");
  const { isSignedIn, isAdmin, user } = useSession();
  const navigate = useNavigate();
  const language = i18n.language === "af" ? "af" : "en";
  const [enabled, setEnabled] = useState(false);
  const [open, setOpen] = useState(false);
  const [notchHidden, setNotchHidden] = useState(true);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Msg[]>([]);
  const [typing, setTyping] = useState(false);
  const [writingFrom, setWritingFrom] = useState<string[]>([]);
  const [home, setHome] = useState<Home | null>(null);
  const [homeFailed, setHomeFailed] = useState(false);
  const [accepting, setAccepting] = useState(false);
  const [pending, setPending] = useState<{ text: string; cost: number; balance: number } | null>(
    null,
  );
  const [queued, setQueued] = useState<string | null>(null);
  const [askFeedback, setAskFeedback] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const answered = useRef(0);
  const endRef = useRef<HTMLDivElement>(null);
  const loadedFor = useRef<string | null>(null);
  const available = enabled || isAdmin;

  useEffect(() => {
    setNotchHidden(readStore(NOTCH_KEY) === "yes");
    void getPuntAiStatus()
      .then((s) => setEnabled(s.enabled))
      .catch(() => setEnabled(false));
  }, []);

  // The browser copy belongs to one member; signing out clears what is on screen.
  useEffect(() => {
    const id = user?.id ?? null;
    let stored: Msg[] = [];
    if (id) {
      try {
        stored = JSON.parse(readStore(historyKey(id)) ?? "[]") as Msg[];
      } catch {
        stored = [];
      }
    }
    loadedFor.current = id;
    setMessages(Array.isArray(stored) ? stored : []);
    setPending(null);
  }, [user?.id]);

  useEffect(() => {
    const id = loadedFor.current;
    if (!id || messages.length === 0) return;
    writeStore(
      historyKey(id),
      JSON.stringify(messages.slice(-MAX_STORED).map((m) => ({ ...m, fresh: false }))),
    );
  }, [messages]);

  const loadHome = useCallback(() => {
    setHomeFailed(false);
    setSyncing(true);
    void getPuntAiHome()
      .then((next) => {
        setHome(next);
        // A purchase or upgrade clears any earlier "needs credits" state.
        if (next.plan !== "credits" || next.balance > 0)
          setMessages((current) =>
            current.some((m) => m.upgrade)
              ? current.map((m) => (m.upgrade ? { ...m, upgrade: false } : m))
              : current,
          );
        setPending((current) =>
          current && next.plan === "credits" ? { ...current, balance: next.balance } : null,
        );
      })
      .catch(() => setHomeFailed(true))
      .finally(() => setSyncing(false));
  }, []);

  useEffect(() => {
    setHome(null);
  }, [user?.id]);

  // Plan and balance stay in step with the wallet: on open, on return to the tab (for example from checkout),
  // and every 20 seconds while a credits member has the chat open.
  const onCredits = home?.plan === "credits";
  useEffect(() => {
    if (!open || !isSignedIn) return;
    loadHome();
    const refresh = () => {
      if (document.visibilityState === "visible") loadHome();
    };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [open, isSignedIn, user?.id, loadHome]);

  useEffect(() => {
    if (!open || !isSignedIn || !onCredits) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") loadHome();
    }, 20_000);
    return () => window.clearInterval(timer);
  }, [open, isSignedIn, onCredits, loadHome]);

  useEffect(() => {
    const onOpen = (event: Event) => {
      const { question, send: sendNow } = (event as CustomEvent<PuntAiOpenDetail>).detail ?? {};
      writeStore(NOTCH_KEY, null);
      setNotchHidden(false);
      if (question) setInput(question);
      if (question && sendNow) setQueued(question);
      setOpen(true);
    };
    window.addEventListener(PUNT_AI_OPEN_EVENT, onOpen);
    return () => window.removeEventListener(PUNT_AI_OPEN_EVENT, onOpen);
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, typing, pending, open]);

  const add = (message: Msg) => setMessages((current) => [...current, message]);

  const send = useCallback(
    async (value: string, confirmed = false) => {
      const text = value.trim();
      if (!text || typing) return;
      if (!isSignedIn) {
        void navigate({ to: "/join" });
        return;
      }
      if (!confirmed) add({ role: "user", text });
      setInput("");
      setPending(null);
      setAskFeedback(false);
      setTyping(true);
      setWritingFrom([]);
      const history = messages
        .filter((m) => m.role === "ai" && m.question)
        .slice(-3)
        .map((m) => ({ question: m.question as string, answer: m.text.slice(0, 8_000) }));
      try {
        const stream = await askPuntAi({ data: { message: text, language, confirmed, history } });
        let final: Extract<PuntAiStreamEvent, { type: "result" }>["result"] | undefined;
        for await (const event of stream) {
          if (event.type === "stage") setWritingFrom([...new Set(event.domains)]);
          else final = event.result;
        }
        if (!final) throw new Error("PUNT AI stream ended without a result.");
        const result = final;
        if (result.ok) {
          add({
            role: "ai",
            text: result.answer,
            sources: result.sources,
            mode: result.mode,
            notice: result.notice,
            creditsCharged: result.creditsCharged,
            usageId: result.usageId,
            question: text,
            followups: result.followups,
            fresh: true,
          });
          answered.current += 1;
          const since = Date.now() - Number(readStore(FEEDBACK_KEY) ?? 0);
          if (
            (answered.current - FEEDBACK_FIRST) % FEEDBACK_EVERY === 0 &&
            since > FEEDBACK_QUIET_MS
          )
            setAskFeedback(true);
          if (result.balance !== null) {
            const balance = result.balance;
            setHome((current) => (current ? { ...current, balance } : current));
          }
        } else if (result.code === "confirm_required" && "cost" in result) {
          setPending({ text, cost: result.cost, balance: result.balance });
        } else if (result.code === "upgrade_required" && "cost" in result) {
          add({
            role: "ai",
            text: t("upgrade.body", { cost: result.cost, balance: result.balance }),
            upgrade: true,
          });
        } else {
          if (result.code === "notice_required")
            setHome((current) => (current ? { ...current, noticeAccepted: false } : current));
          add({ role: "ai", text: t(`error.${result.code}`) });
        }
      } catch (error) {
        console.error("PUNT AI request failed", error);
        add({ role: "ai", text: t("error.unavailable") });
      } finally {
        setTyping(false);
      }
    },
    [typing, isSignedIn, navigate, language, t, messages],
  );

  // A question sent from elsewhere (a match drawer) is asked once the chat is ready for it.
  useEffect(() => {
    if (!queued || !open || typing) return;
    if (isSignedIn && !home) return;
    if (isSignedIn && home && !home.noticeAccepted) return;
    setQueued(null);
    void send(queued);
  }, [queued, open, typing, isSignedIn, home, send]);

  const rate = (index: number, usageId: string, rating: 1 | -1) => {
    setMessages((current) => current.map((m, i) => (i === index ? { ...m, rating } : m)));
    void ratePuntAi({ data: { usageId, rating } });
  };

  const clearHistory = async () => {
    if (!window.confirm(t("history.confirm"))) return;
    const result = await deletePuntAiHistory().catch(() => ({ ok: false }));
    if (!result.ok) {
      add({ role: "ai", text: t("history.failed") });
      return;
    }
    if (user?.id) writeStore(historyKey(user.id), null);
    setMessages([]);
    setAskFeedback(false);
  };

  const accept = async () => {
    setAccepting(true);
    const result = await acceptPuntAiNotice().catch(() => ({ ok: false }));
    setAccepting(false);
    if (result.ok) setHome((current) => (current ? { ...current, noticeAccepted: true } : current));
    else setHomeFailed(true);
  };

  const choose = (prompt: PuntAiPrompt) => {
    if (prompt.kind === "ask") {
      void send(t(`prompt.${prompt.key}.question`, prompt.params));
      return;
    }
    add({ role: "user", text: t(`prompt.${prompt.key}.title`) });
    add({ role: "ai", text: insightText(prompt, t), own: true, fresh: true });
    void trackPuntAiInsight();
  };

  if (!available) return null;

  const prompts = home?.prompts ?? [];
  const needsNotice = isSignedIn && home !== null && !home.noticeAccepted;
  const ready = !isSignedIn || home?.noticeAccepted === true;
  const generic: PuntAiPrompt[] = [{ id: "how", kind: "ask", key: "howLock", params: {} }];

  return (
    <>
      {!notchHidden && !open && (
        <div className="fixed right-0 top-1/2 z-45 flex w-7 -translate-y-1/2 flex-col bg-ink text-ink-foreground shadow-lift">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label={t("notch.open")}
            className="grid h-11 place-items-center border-l-2 border-primary transition-colors hover:bg-ink/90"
          >
            <PuntAiMark className="size-5" />
          </button>
          <button
            type="button"
            onClick={() => {
              writeStore(NOTCH_KEY, "yes");
              setNotchHidden(true);
            }}
            aria-label={t("notch.dismiss")}
            className="grid h-6 place-items-center border-l-2 border-t border-primary border-t-ink-foreground/20 text-ink-foreground/60 hover:text-ink-foreground"
          >
            <X className="size-3" />
          </button>
        </div>
      )}

      <AnimatePresence>
        {open && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
              className="fixed inset-0 z-50 bg-ink/50 backdrop-blur-sm"
            />
            <motion.aside
              role="dialog"
              aria-label="PUNT AI"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 30, stiffness: 300 }}
              className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-border bg-background shadow-lift"
            >
              <header className="border-b-4 border-primary bg-ink px-4 pb-3 pt-[max(1rem,env(safe-area-inset-top))] text-ink-foreground">
                <div className="flex items-center justify-between gap-2">
                  <PuntAiLogo onInk />
                  <div className="flex">
                    {isSignedIn && (
                      <button
                        type="button"
                        onClick={loadHome}
                        disabled={syncing}
                        aria-label={t("refresh")}
                        title={t("refresh")}
                        className="grid size-10 place-items-center text-ink-foreground/70 hover:text-ink-foreground"
                      >
                        <RefreshCw className={`size-4 ${syncing ? "animate-spin" : ""}`} />
                      </button>
                    )}
                    {isSignedIn && messages.length > 0 && (
                      <button
                        type="button"
                        onClick={() => void clearHistory()}
                        aria-label={t("history.delete")}
                        title={t("history.delete")}
                        className="grid size-10 place-items-center text-ink-foreground/70 hover:text-ink-foreground"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setOpen(false)}
                      aria-label={t("close")}
                      className="grid size-10 place-items-center text-ink-foreground/70 hover:text-ink-foreground"
                    >
                      <X className="size-5" />
                    </button>
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-ink-foreground/70">
                    {t("version", { version: PUNT_AI_VERSION })}
                  </span>
                  {home && (
                    <span className="tnum border border-ink-foreground/30 px-2 py-1 font-bold">
                      {home.plan === "credits"
                        ? t("plan.credits", { count: home.balance })
                        : t(`plan.${home.plan}`)}
                    </span>
                  )}
                </div>
              </header>

              <div
                className="flex-1 space-y-4 overflow-y-auto bg-muted/40 px-4 py-4"
                role="log"
                aria-live="polite"
              >
                {messages.length === 0 && (
                  <div>
                    <h2 className="text-2xl leading-tight">{t("hero.title")}</h2>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {t("intro")}
                    </p>
                  </div>
                )}

                {messages.length === 0 && ready && (
                  <PromptList
                    prompts={isSignedIn ? prompts : generic}
                    loading={isSignedIn && !home && !homeFailed}
                    disabled={typing}
                    onChoose={choose}
                  />
                )}

                {messages.map((message, index) =>
                  message.role === "user" ? (
                    <div
                      key={index}
                      className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap bg-ink px-4 py-3 text-sm leading-relaxed text-ink-foreground"
                    >
                      {message.text}
                    </div>
                  ) : (
                    <div key={index} className="flex items-start gap-2">
                      <PuntAiMark className="mt-1 size-7 shrink-0" />
                      <div className="min-w-0 flex-1 border border-border border-l-4 border-l-primary bg-background px-4 py-3 text-sm leading-relaxed">
                        {(message.mode || message.own) && (
                          <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.12em] text-primary">
                            {message.own
                              ? t("mode.own")
                              : t(message.mode === "live_web" ? "mode.live" : "mode.internal")}
                            {message.creditsCharged
                              ? ` · ${t("charged", { count: message.creditsCharged })}`
                              : ""}
                          </p>
                        )}
                        {message.notice && (
                          <p className="mb-2 border border-border bg-muted px-3 py-2 text-xs text-muted-foreground">
                            {message.notice}
                          </p>
                        )}
                        <Reveal text={message.text} animate={message.fresh === true} />
                        {message.upgrade && (
                          <button
                            type="button"
                            className="mt-3 bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:bg-primary/90"
                            onClick={() => {
                              void trackPuntAiUpgradeClick();
                              setOpen(false);
                              void navigate({ to: "/pricing" });
                            }}
                          >
                            {t("upgrade.cta")}
                          </button>
                        )}
                        {message.sources && message.sources.length > 0 && (
                          <div className="mt-3 border-t border-border pt-2">
                            <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                              {t("sources")}
                            </p>
                            <div className="flex flex-wrap gap-2">
                              {message.sources.map((source, sourceIndex) => (
                                <a
                                  key={source.url}
                                  href={source.url}
                                  target={source.url.startsWith("http") ? "_blank" : undefined}
                                  rel={
                                    source.url.startsWith("http")
                                      ? "noopener noreferrer"
                                      : undefined
                                  }
                                  className="inline-flex items-center gap-1 border border-border px-2 py-1 text-[11px] font-medium hover:border-primary hover:text-primary"
                                >
                                  {message.mode === "live_web" && (
                                    <span className="font-bold text-primary">
                                      [{sourceIndex + 1}]
                                    </span>
                                  )}
                                  <span className="max-w-[14rem] truncate">
                                    {source.domain ?? source.title.replace(/[*#]/g, "")}
                                  </span>
                                  {source.url.startsWith("http") && (
                                    <ExternalLink className="size-3" />
                                  )}
                                </a>
                              ))}
                            </div>
                          </div>
                        )}
                        {index === messages.length - 1 &&
                          message.followups &&
                          message.followups.length > 0 && (
                            <div className="mt-3 flex flex-col items-start gap-2">
                              {message.followups.map((followup) => (
                                <button
                                  key={followup}
                                  type="button"
                                  disabled={typing}
                                  onClick={() => void send(followup)}
                                  className="border border-primary px-3 py-2 text-left text-xs font-semibold hover:bg-primary hover:text-primary-foreground"
                                >
                                  {followup.replace(/[*#]/g, "")}
                                </button>
                              ))}
                            </div>
                          )}
                        {message.usageId && (
                          <div className="mt-3 flex justify-end gap-2">
                            {([1, -1] as const).map((value) => (
                              <button
                                key={value}
                                type="button"
                                aria-label={t(value === 1 ? "rate.up" : "rate.down")}
                                aria-pressed={message.rating === value}
                                onClick={() => rate(index, message.usageId as string, value)}
                                className={`grid size-8 place-items-center border ${
                                  message.rating === value
                                    ? "border-primary bg-primary text-primary-foreground"
                                    : "border-border text-muted-foreground hover:text-foreground"
                                }`}
                              >
                                {value === 1 ? (
                                  <ThumbsUp className="size-3.5" />
                                ) : (
                                  <ThumbsDown className="size-3.5" />
                                )}
                              </button>
                            ))}
                          </div>
                        )}
                        {message.usageId && message.rating && (
                          <PuntAiRatingReply usageId={message.usageId} rating={message.rating} />
                        )}
                      </div>
                    </div>
                  ),
                )}
                {typing && (
                  <div className="flex items-center gap-2">
                    <PuntAiMark className="size-7 shrink-0" />
                    <span className="flex gap-1" aria-hidden="true">
                      {[0, 150, 300].map((delay) => (
                        <span
                          key={delay}
                          style={{ animationDelay: `${delay}ms` }}
                          className="size-2 animate-pulse bg-primary"
                        />
                      ))}
                    </span>
                    <span className="min-w-0 text-xs text-muted-foreground">
                      {writingFrom.length > 0
                        ? t("writing", { sources: writingFrom.join(", ") })
                        : t("thinking")}
                    </span>
                  </div>
                )}
                {pending && (
                  <div className="border-2 border-primary bg-background p-4 text-sm">
                    <p>{t("confirm.body", { cost: pending.cost, balance: pending.balance })}</p>
                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        className="bg-primary px-4 py-2 text-xs font-bold text-primary-foreground"
                        onClick={() => void send(pending.text, true)}
                      >
                        {t("confirm.yes")}
                      </button>
                      <button
                        type="button"
                        className="border border-border px-4 py-2 text-xs font-bold"
                        onClick={() => setPending(null)}
                      >
                        {t("confirm.no")}
                      </button>
                    </div>
                  </div>
                )}
                {askFeedback && !typing && (
                  <PuntAiFeedback
                    onDone={() => {
                      writeStore(FEEDBACK_KEY, String(Date.now()));
                      setAskFeedback(false);
                    }}
                  />
                )}
                {needsNotice && (
                  <div className="border-2 border-ink bg-background p-4 text-sm">
                    <p className="flex items-center gap-2 font-display font-extrabold">
                      <ShieldCheck className="size-4 text-primary" />
                      {t("data.title")}
                    </p>
                    <p className="mt-2 leading-relaxed">{t("data.body")}</p>
                    <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                      {t("data.detail")}{" "}
                      <a href="/privacy" className="underline">
                        {t("privacy")}
                      </a>
                    </p>
                    <button
                      type="button"
                      disabled={accepting}
                      onClick={() => void accept()}
                      className="mt-3 w-full bg-primary px-4 py-3 text-sm font-bold text-primary-foreground disabled:opacity-50"
                    >
                      {t("data.accept")}
                    </button>
                  </div>
                )}
                {isSignedIn && homeFailed && (
                  <button type="button" onClick={loadHome} className="text-xs underline">
                    {t("retry")}
                  </button>
                )}
                <div ref={endRef} />
              </div>

              <div className="border-t border-border px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
                {messages.length > 0 && ready && prompts.length > 0 && (
                  <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
                    {prompts.map((prompt) => (
                      <button
                        key={prompt.id}
                        type="button"
                        onClick={() => choose(prompt)}
                        disabled={typing}
                        className="shrink-0 border border-border px-3 py-2 text-xs font-medium hover:border-primary hover:text-primary disabled:opacity-50"
                      >
                        {t(
                          `prompt.${prompt.key}.title`,
                          prompt.kind === "ask" ? prompt.params : {},
                        )}
                      </button>
                    ))}
                  </div>
                )}
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    void send(input);
                  }}
                  className="flex items-center gap-2 border-2 border-ink py-1 pl-3 pr-1 focus-within:border-primary"
                >
                  <input
                    value={input}
                    onChange={(event) => setInput(event.target.value)}
                    placeholder={t("placeholder")}
                    aria-label={t("placeholder")}
                    maxLength={1_000}
                    disabled={typing || !ready}
                    className="min-w-0 flex-1 bg-transparent py-2 text-base outline-none placeholder:text-muted-foreground disabled:opacity-60 sm:text-sm"
                  />
                  <button
                    type="submit"
                    aria-label={t("send")}
                    disabled={typing || !ready || !input.trim()}
                    className="grid size-10 shrink-0 place-items-center bg-primary text-primary-foreground disabled:opacity-40"
                  >
                    <ArrowUp className="size-5" />
                  </button>
                </form>
                <p className="mt-2 text-[11px] text-muted-foreground">
                  {t("disclaimer")} {t("data.short")}{" "}
                  <a href="/privacy" className="underline">
                    {t("privacy")}
                  </a>
                </p>
                <RgNotice variant="compact" className="mt-1" />
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}

function PromptList({
  prompts,
  loading,
  disabled,
  onChoose,
}: {
  prompts: PuntAiPrompt[];
  loading: boolean;
  disabled: boolean;
  onChoose: (prompt: PuntAiPrompt) => void;
}) {
  const { t } = useTranslation("punt-ai");
  if (loading)
    return (
      <div className="space-y-2" aria-label={t("loadingPrompts")}>
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-14 animate-pulse bg-muted" />
        ))}
      </div>
    );
  return (
    <div className="space-y-4">
      {(["ask", "insight"] as const).map((kind) => {
        const group = prompts.filter((p) => p.kind === kind);
        if (!group.length) return null;
        return (
          <section key={kind}>
            <h3 className="mb-2 text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
              {t(kind === "ask" ? "group.ask" : "group.insight")}
            </h3>
            <div className="space-y-2">
              {group.map((prompt) => {
                const Icon = PROMPT_ICON[prompt.key];
                return (
                  <button
                    key={prompt.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => onChoose(prompt)}
                    className="group flex w-full items-center gap-3 border border-border bg-background p-3 text-left transition-colors hover:border-primary disabled:opacity-50"
                  >
                    <span className="grid size-9 shrink-0 place-items-center bg-ink text-ink-foreground group-hover:bg-primary">
                      <Icon className="size-4" />
                    </span>
                    <span className="min-w-0 text-sm font-semibold leading-snug">
                      {t(`prompt.${prompt.key}.title`, prompt.kind === "ask" ? prompt.params : {})}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

/** Menu and page links to reopen PUNT AI. Renders nothing while it is switched off. */
export function PuntAiLink({
  question,
  className,
  onOpen,
}: {
  question?: string;
  className?: string;
  onOpen?: () => void;
}) {
  const { t } = useTranslation("punt-ai");
  const { isAdmin } = useSession();
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    void getPuntAiStatus()
      .then((s) => setEnabled(s.enabled))
      .catch(() => setEnabled(false));
  }, []);
  if (!enabled && !isAdmin) return null;
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        onOpen?.();
        openPuntAi(question);
      }}
    >
      <PuntAiMark className="size-4" />
      {t(question ? "ask" : "menu")}
    </button>
  );
}
