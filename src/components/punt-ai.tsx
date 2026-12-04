import { AnimatePresence, motion } from "motion/react";
import { ExternalLink, Send, Sparkles, ThumbsDown, ThumbsUp, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import { RgNotice } from "@/components/rg-notice";
import { useSession } from "@/components/session";
import { openPuntAi, PUNT_AI_OPEN_EVENT } from "@/lib/punt-ai-events";
import {
  deletePuntAiHistory,
  getPuntAiChatOptIn,
  getPuntAiStatus,
  ratePuntAi,
  setPuntAiChatOptIn,
  trackPuntAiUpgradeClick,
} from "@/lib/punt-ai-member.functions";
import { askPuntAi } from "@/lib/punt-ai.functions";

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
  fresh?: boolean;
};

const NOTCH_KEY = "puntr:punt-ai:notch-dismissed";
const historyKey = (userId: string) => `puntr:punt-ai:history:${userId}`;
const MAX_STORED = 60;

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

/** Reveals a new answer progressively. The full text is already here, so nothing is lost if it is skipped. */
function Reveal({ text, animate }: { text: string; animate: boolean }) {
  const [length, setLength] = useState(animate ? 0 : text.length);
  useEffect(() => {
    if (length >= text.length) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setLength(text.length);
      return;
    }
    const timer = window.setTimeout(() => setLength((n) => n + 6), 16);
    return () => window.clearTimeout(timer);
  }, [length, text]);
  return <div className="whitespace-pre-wrap">{text.slice(0, length)}</div>;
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
  const [optIn, setOptIn] = useState(false);
  const [pending, setPending] = useState<{ text: string; cost: number; balance: number } | null>(
    null,
  );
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

  useEffect(() => {
    if (!open || !isSignedIn) return;
    void getPuntAiChatOptIn()
      .then((r) => setOptIn(r.granted))
      .catch(() => setOptIn(false));
  }, [open, isSignedIn]);

  useEffect(() => {
    const onOpen = (event: Event) => {
      const question = (event as CustomEvent<{ question?: string }>).detail?.question;
      writeStore(NOTCH_KEY, null);
      setNotchHidden(false);
      if (question) setInput(question);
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
      setTyping(true);
      try {
        const result = await askPuntAi({ data: { message: text, language, confirmed } });
        if (result.ok) {
          add({
            role: "ai",
            text: result.answer,
            sources: result.sources,
            mode: result.mode,
            notice: result.notice,
            creditsCharged: result.creditsCharged,
            usageId: result.usageId,
            fresh: true,
          });
        } else if (result.code === "confirm_required" && "cost" in result) {
          setPending({ text, cost: result.cost, balance: result.balance });
        } else if (result.code === "upgrade_required" && "cost" in result) {
          add({
            role: "ai",
            text: t("upgrade.body", { cost: result.cost, balance: result.balance }),
            upgrade: true,
          });
        } else {
          add({ role: "ai", text: t(`error.${result.code}`) });
        }
      } catch (error) {
        console.error("PUNT AI request failed", error);
        add({ role: "ai", text: t("error.unavailable") });
      } finally {
        setTyping(false);
      }
    },
    [typing, isSignedIn, navigate, language, t],
  );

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
  };

  const changeOptIn = async (granted: boolean) => {
    setOptIn(granted);
    const result = await setPuntAiChatOptIn({ data: { granted } }).catch(() => ({ ok: false }));
    if (!result.ok) setOptIn(!granted);
  };

  if (!available) return null;

  const suggestions = [t("suggestion.table"), t("suggestion.lock"), t("suggestion.units")];

  return (
    <>
      {!notchHidden && !open && (
        <div className="fixed right-0 top-1/2 z-45 flex -translate-y-1/2 flex-col border border-r-0 border-border bg-background shadow-lift">
          <button
            type="button"
            onClick={() => {
              writeStore(NOTCH_KEY, "yes");
              setNotchHidden(true);
            }}
            aria-label={t("notch.dismiss")}
            className="grid size-8 place-items-center border-b border-border hover:bg-muted"
          >
            <X className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label={t("notch.open")}
            className="flex w-8 items-center justify-center gap-1.5 py-3 text-[11px] font-extrabold uppercase tracking-wide text-ink [writing-mode:vertical-rl]"
          >
            <Sparkles className="size-3.5 text-primary" />
            PUNT AI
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
              className="fixed inset-0 z-50 bg-ink/40 backdrop-blur-sm"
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
              <header className="flex items-center justify-between border-b border-border px-5 py-4">
                <div className="flex items-center gap-2.5">
                  <span className="grid size-9 place-items-center bg-ink text-ink-foreground">
                    <Sparkles className="size-4 text-primary" />
                  </span>
                  <div>
                    <p className="font-display text-sm font-extrabold uppercase tracking-wide">
                      PUNT AI
                    </p>
                    <p className="text-xs text-muted-foreground">{t("subtitle")}</p>
                  </div>
                </div>
                <div className="flex gap-1">
                  {isSignedIn && (
                    <button
                      type="button"
                      onClick={() => void clearHistory()}
                      aria-label={t("history.delete")}
                      title={t("history.delete")}
                      className="grid size-8 place-items-center hover:bg-muted"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label={t("close")}
                    className="grid size-8 place-items-center hover:bg-muted"
                  >
                    <X className="size-4" />
                  </button>
                </div>
              </header>

              <div
                className="flex-1 space-y-4 overflow-y-auto px-5 py-5"
                role="log"
                aria-live="polite"
              >
                <div className="max-w-[88%] bg-muted px-4 py-3 text-sm leading-relaxed">
                  {t("intro")}
                </div>
                {messages.map((message, index) => (
                  <div
                    key={index}
                    className={`max-w-[88%] px-4 py-3 text-sm leading-relaxed ${
                      message.role === "user"
                        ? "ml-auto whitespace-pre-wrap bg-primary text-primary-foreground"
                        : "bg-muted text-foreground"
                    }`}
                  >
                    {message.mode && (
                      <p className="mb-2 text-[9px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                        {t(message.mode === "live_web" ? "mode.live" : "mode.internal")}
                        {message.creditsCharged
                          ? ` · ${t("charged", { count: message.creditsCharged })}`
                          : ""}
                      </p>
                    )}
                    {message.notice && (
                      <p className="mb-2 border border-border bg-background/70 px-2.5 py-2 text-xs text-muted-foreground">
                        {message.notice}
                      </p>
                    )}
                    {message.role === "ai" ? (
                      <Reveal text={message.text} animate={message.fresh === true} />
                    ) : (
                      message.text
                    )}
                    {message.upgrade && (
                      <button
                        type="button"
                        className="mt-3 bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground"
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
                      <div className="mt-3 border-t border-border/70 pt-2">
                        <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                          {t("sources")}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {message.sources.map((source) => (
                            <a
                              key={source.url}
                              href={source.url}
                              target={source.url.startsWith("http") ? "_blank" : undefined}
                              rel={
                                source.url.startsWith("http") ? "noopener noreferrer" : undefined
                              }
                              className="inline-flex items-center gap-1 border border-border bg-background px-2 py-1 text-[11px] font-medium text-foreground hover:border-primary hover:text-primary"
                            >
                              {source.title}
                              {source.url.startsWith("http") && <ExternalLink className="size-3" />}
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                    {message.usageId && (
                      <div className="mt-2 flex gap-1">
                        {([1, -1] as const).map((value) => (
                          <button
                            key={value}
                            type="button"
                            aria-label={t(value === 1 ? "rate.up" : "rate.down")}
                            aria-pressed={message.rating === value}
                            onClick={() => rate(index, message.usageId as string, value)}
                            className={`grid size-7 place-items-center border ${
                              message.rating === value
                                ? "border-primary text-primary"
                                : "border-border text-muted-foreground"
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
                  </div>
                ))}
                {typing && <p className="text-xs text-muted-foreground">{t("thinking")}</p>}
                {pending && (
                  <div className="border border-primary p-3 text-sm">
                    <p>{t("confirm.body", { cost: pending.cost, balance: pending.balance })}</p>
                    <div className="mt-2 flex gap-2">
                      <button
                        type="button"
                        className="bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground"
                        onClick={() => void send(pending.text, true)}
                      >
                        {t("confirm.yes")}
                      </button>
                      <button
                        type="button"
                        className="border border-border px-3 py-1.5 text-xs font-bold"
                        onClick={() => setPending(null)}
                      >
                        {t("confirm.no")}
                      </button>
                    </div>
                  </div>
                )}
                <div ref={endRef} />
              </div>

              <div className="border-t border-border px-5 py-4">
                {messages.length === 0 && (
                  <div className="mb-3 flex flex-wrap gap-2">
                    {suggestions.map((suggestion) => (
                      <button
                        key={suggestion}
                        type="button"
                        onClick={() => void send(suggestion)}
                        disabled={typing}
                        className="border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground hover:border-primary hover:text-primary disabled:opacity-50"
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                )}
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    void send(input);
                  }}
                  className="flex items-center gap-2 border border-border py-1.5 pl-4 pr-1.5"
                >
                  <input
                    value={input}
                    onChange={(event) => setInput(event.target.value)}
                    placeholder={t("placeholder")}
                    aria-label={t("placeholder")}
                    maxLength={1_000}
                    disabled={typing}
                    className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                  />
                  <button
                    type="submit"
                    aria-label={t("send")}
                    disabled={typing || !input.trim()}
                    className="grid size-9 shrink-0 place-items-center bg-primary text-primary-foreground disabled:opacity-50"
                  >
                    <Send className="size-4" />
                  </button>
                </form>
                {isSignedIn && (
                  <label className="mt-3 flex items-start gap-2 text-[11px] leading-relaxed text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={optIn}
                      onChange={(event) => void changeOptIn(event.target.checked)}
                      className="mt-0.5"
                    />
                    <span>
                      {t("optIn")}{" "}
                      <a href="/privacy" className="underline">
                        {t("privacy")}
                      </a>
                    </span>
                  </label>
                )}
                <p className="mt-2 text-[11px] text-muted-foreground">{t("disclaimer")}</p>
                <RgNotice variant="compact" className="mt-1" />
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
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
      <Sparkles className="size-4 text-primary" />
      {t(question ? "ask" : "menu")}
    </button>
  );
}
