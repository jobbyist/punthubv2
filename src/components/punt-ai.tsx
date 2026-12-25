import { AnimatePresence, motion } from "motion/react";
import "@/components/punt-feature-experience.css";
import { openTopUp } from "@/lib/topup";
import {
  ArrowUp,
  BarChart3,
  Check,
  Clipboard,
  XCircle,
  CalendarClock,
  Database,
  Newspaper,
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
import { TeamLogo } from "@/components/team-logo";
import { PuntAiRatingReply } from "@/components/punt-ai-rating-reply";
import { PuntAiSponsor } from "@/components/punt-ai-sponsor";
import { sponsorFollows } from "@/lib/punt-ai-actions";
import { formatDate } from "@/lib/format";
import { LOW_CREDITS } from "@/lib/plan-catalog";
import { PuntAiDeeper } from "@/components/punt-ai-deeper";
import { PuntAiActions } from "@/components/punt-ai-actions";
import { PuntAiNotch } from "@/components/punt-ai-notch";
import { MatchHero, QuickQuestions } from "@/components/punt-ai-quick";
import { PuntPicksPrompt } from "@/components/puntpicks/puntpicks-prompt";
import { PuntAiSources } from "@/components/punt-ai-sources";
import { useIsMobile } from "@/hooks/use-mobile";
import { useVisualViewport } from "@/hooks/use-visual-viewport";
import { puntAiPageMatch, type PuntAiMatch } from "@/lib/punt-ai-events";
import { QUICK_QUESTIONS } from "@/lib/punt-ai-ui";
import { Drawer } from "vaul";
import { PuntAiText } from "@/components/punt-ai-text";
import { RgNotice } from "@/components/rg-notice";
import { useSession } from "@/components/session";
import { trackEvent } from "@/lib/analytics";
import { openPuntAi, PUNT_AI_OPEN_EVENT, type PuntAiOpenDetail } from "@/lib/punt-ai-events";
import { puntAiVersion } from "@/lib/punt-ai.logic";
import {
  acceptPuntAiNotice,
  deletePuntAiHistory,
  getPuntAiHome,
  getPuntAiStatus,
  ratePuntAi,
  trackPuntAiInsight,
} from "@/lib/punt-ai-member.functions";
import {
  MatchThreads,
  ResearchSkeleton,
  RetryButton,
  ShareCardButton,
  Walkthrough,
} from "@/components/punt-ai-extras";
import { matchThreads, PUNT_AI_RETRYABLE } from "@/lib/punt-ai-extras";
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
  /** A "your numbers" card worked out by Puntr, not an AI answer. */
  own?: boolean;
  question?: string;
  /** Set on messages in a match thread. */
  matchId?: string | undefined;
  match?: PuntAiMatch | undefined;
  /** The question to ask again after a failure that cost nothing. */
  retry?: string | undefined;
  followups?: string[];
  /** A gambling-harm reply. */
  quiet?: boolean | undefined;
  fresh?: boolean;
  /** A sponsored card may follow this answer, in this visit only. */
  sponsorTurn?: number | undefined;
};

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
  const [match, setMatch] = useState<PuntAiMatch | null>(null);
  const mobile = useIsMobile();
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
  const [copiedUsageId, setCopiedUsageId] = useState<string | null>(null);
  const answered = useRef(0);
  const endRef = useRef<HTMLDivElement>(null);
  const transcriptRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const loadedFor = useRef<string | null>(null);
  const available = enabled || isAdmin;
  // Keeps the composer above the on-screen keyboard on phones and tablets (iOS does not resize the page for it).
  const viewport = useVisualViewport(open);
  useEffect(() => {
    const field = composerRef.current;
    if (!field) return;
    field.style.height = "44px";
    if (input) field.style.height = `${Math.min(field.scrollHeight, 120)}px`;
  }, [input]);
  useEffect(() => {
    if (!open) return;
    const transcript = transcriptRef.current;
    if (transcript) transcript.scrollTo({ top: transcript.scrollHeight, behavior: "smooth" });
  }, [open, viewport.keyboardOpen, viewport.height, messages, typing, pending]);

  useEffect(() => {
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
      JSON.stringify(
        messages.slice(-MAX_STORED).map((m) => ({ ...m, fresh: false, sponsorTurn: undefined })),
      ),
    );
  }, [messages]);

  const loadHome = useCallback(() => {
    setHomeFailed(false);
    setSyncing(true);
    void getPuntAiHome()
      .then((next) => {
        setHome(next);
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
      const {
        question,
        send: sendNow,
        match: about,
      } = (event as CustomEvent<PuntAiOpenDetail>).detail ?? {};
      setMatch(about ?? null);
      if (question) setInput(question);
      if (question && sendNow) setQueued(question);
      setOpen(true);
    };
    window.addEventListener(PUNT_AI_OPEN_EVENT, onOpen);
    return () => window.removeEventListener(PUNT_AI_OPEN_EVENT, onOpen);
  }, []);

  useEffect(() => {
    const transcript = transcriptRef.current;
    if (transcript) transcript.scrollTo({ top: transcript.scrollHeight, behavior: "smooth" });
  }, [messages, typing, pending, open]);

  const matchId = match?.id;
  useEffect(() => {
    // Opening counts once per open; the question text is never sent.
    if (open) trackEvent("punt_ai_opened", { kind: matchId ? "match" : "general" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const add = (message: Msg) =>
    setMessages((current) => [...current, { ...message, matchId, match: match ?? undefined }]);
  const thread = matchId ? messages.filter((m) => m.matchId === matchId) : messages;

  const send = useCallback(
    async (value: string, confirmed = false) => {
      const text = value.trim();
      const say = (message: Msg) =>
        setMessages((current) => [...current, { ...message, matchId, match: match ?? undefined }]);
      if (!text || typing) return;
      if (typeof navigator !== "undefined") navigator.vibrate?.(12);
      if (!isSignedIn) {
        void navigate({ to: "/join" });
        return;
      }
      if (!confirmed) say({ role: "user", text });
      const kind = matchId ? "match" : "general";
      const startedAt = Date.now();
      if (!confirmed) trackEvent("punt_ai_question_sent", { kind });
      setInput("");
      setPending(null);
      setAskFeedback(false);
      setTyping(true);
      setWritingFrom([]);
      const history = messages
        .filter((m) => m.role === "ai" && m.question && (!matchId || m.matchId === matchId))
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
        trackEvent("punt_ai_answer_received", {
          result: result.ok ? "ok" : String(result.code),
          kind,
          duration_ms: Date.now() - startedAt,
        });
        if (result.ok) {
          say({
            role: "ai",
            text: result.answer,
            sources: result.sources,
            mode: result.mode,
            notice: result.notice,
            creditsCharged: result.creditsCharged,
            usageId: result.usageId,
            question: text,
            followups: result.followups,
            quiet: result.quiet,
            fresh: true,
            sponsorTurn: sponsorFollows(answered.current + 1) ? answered.current + 1 : undefined,
          });
          answered.current += 1;
          const since = Date.now() - Number(readStore(FEEDBACK_KEY) ?? 0);
          if (
            (answered.current - FEEDBACK_FIRST) % FEEDBACK_EVERY === 0 &&
            since > FEEDBACK_QUIET_MS
          )
            setAskFeedback(true);
          setHome((current) =>
            current
              ? {
                  ...current,
                  balance: result.balance ?? current.balance,
                  left: result.left ?? current.left,
                }
              : current,
          );
        } else if (result.code === "confirm_required" && "cost" in result) {
          setPending({ text, cost: result.cost, balance: result.balance });
        } else if (
          (result.code === "upgrade_required" || result.code === "fair_use_reached") &&
          "cost" in result
        ) {
          // The question goes back into the box and the ways to carry on open over it. Nothing is lost.
          setMessages((current) =>
            current.at(-1)?.role === "user" && current.at(-1)?.text === text
              ? current.slice(0, -1)
              : current,
          );
          setInput(text);
          setOpen(false);
          window.setTimeout(
            () =>
              openTopUp({
                placement: "punt_ai",
                use: "answer",
                question: { text, match: match ?? undefined },
              }),
            250,
          );
        } else {
          if (result.code === "notice_required")
            setHome((current) => (current ? { ...current, noticeAccepted: false } : current));
          say({
            role: "ai",
            text: t(`error.${result.code}`),
            retry: PUNT_AI_RETRYABLE.includes(result.code) ? text : undefined,
          });
        }
      } catch (error) {
        console.error("PUNT AI request failed", error);
        trackEvent("punt_ai_answer_received", {
          result: "unavailable",
          kind,
          duration_ms: Date.now() - startedAt,
        });
        say({ role: "ai", text: t("error.unavailable"), retry: text });
      } finally {
        setTyping(false);
      }
    },
    [typing, isSignedIn, navigate, language, t, messages, matchId, match],
  );

  // A question sent from elsewhere (a match drawer) is asked once the chat is ready for it.
  useEffect(() => {
    if (!queued || !open || typing) return;
    if (isSignedIn && !home) return;
    if (isSignedIn && home && !home.noticeAccepted) return;
    setQueued(null);
    void send(queued);
  }, [queued, open, typing, isSignedIn, home, send]);

  const rate = (usageId: string, rating: 1 | -1) => {
    setMessages((current) => current.map((m) => (m.usageId === usageId ? { ...m, rating } : m)));
    trackEvent("punt_ai_answer_rated", { result: rating === 1 ? "helpful" : "unhelpful" });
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

  // What a member can still spend: the month's credits first, their own once those are gone.
  const left = home ? (home.plan === "pro" ? home.left : home.balance) : 0;
  const low =
    home !== null &&
    home.plan !== "unlimited" &&
    left <= (home.pro ? LOW_CREDITS : home.cost * 2) &&
    (home.pro || left > 0);

  // All mobile PUNT AI sessions use the Vaul bottom sheet, including general chat.
  const sheet = mobile;

  const prompts = home?.prompts ?? [];
  const needsNotice = isSignedIn && home !== null && !home.noticeAccepted;
  const ready = !isSignedIn || home?.noticeAccepted === true;
  const generic: PuntAiPrompt[] = [{ id: "how", kind: "ask", key: "howLock", params: {} }];

  const chat = (
    <>
      <header
        className={`punt-ai-header bg-surface px-4 pb-3 text-foreground ${sheet ? "pt-2" : "pt-[max(1rem,env(safe-area-inset-top))]"}`}
      >
        <div className="flex items-center justify-between gap-2">
          <PuntAiLogo />
          <div className="flex items-center gap-1">
            {home && (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  if (home.pro || home.plan === "unlimited") void navigate({ to: "/wallet" });
                  else openTopUp({ placement: "punt_ai", use: "answer" });
                }}
                className={`flex min-h-11 items-center rounded-full px-4 text-sm font-semibold tnum ${
                  low ? "bg-sun text-sun-ink" : "bg-mint text-mint-ink"
                }`}
              >
                {home.plan === "unlimited" ? t("plan.unlimited") : t("plan.left", { count: left })}
              </button>
            )}
            {isSignedIn && messages.length > 0 && (
              <button
                type="button"
                onClick={() => void clearHistory()}
                aria-label={t("history.delete")}
                title={t("history.delete")}
                className="grid size-11 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <Trash2 className="size-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t("close")}
              className="grid size-11 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="size-5" />
            </button>
          </div>
        </div>
        {low && home && (
          <p className="mt-1 text-[13px] text-muted-foreground">
            {t(home.pro ? "plan.lowPro" : "plan.low", {
              count: left,
              date: home.resetsAt ? formatDate(home.resetsAt) : "",
            })}
          </p>
        )}
        {match && (
          <div className="mt-2 flex items-center gap-2 rounded-2xl bg-card py-2 pl-3 pr-1 text-xs">
            <span className="hidden shrink-0 rounded-full bg-primary/10 px-2 py-1 font-bold text-primary sm:inline">
              {match.competition}
            </span>
            <span className="flex min-w-0 flex-1 items-center justify-center gap-2 truncate text-foreground">
              <TeamLogo team={match.home} size="sm" className="size-6" />
              <span className="truncate">{match.home}</span>
              <span className="shrink-0 text-xs font-bold text-muted-foreground">vs</span>
              <span className="truncate">{match.away}</span>
              <TeamLogo team={match.away} size="sm" className="size-6" />
            </span>
            <button
              type="button"
              onClick={() => setMatch(null)}
              className="shrink-0 rounded-lg px-2 py-1 font-bold text-primary hover:bg-primary/10"
            >
              {t("match.fullChat")}
            </button>
          </div>
        )}
      </header>

      <div
        ref={transcriptRef}
        data-vaul-no-drag
        onTouchMove={() => {
          const active = document.activeElement;
          if (
            active instanceof HTMLElement &&
            (active.tagName === "TEXTAREA" || active.tagName === "INPUT")
          )
            active.blur();
        }}
        className="punt-ai-transcript min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain bg-surface px-3.5 py-3"
        role="log"
        aria-live="polite"
      >
        {thread.length === 0 && match && (
          <>
            <MatchHero match={match} />
            <section>
              <h3 className="mb-2 flex items-baseline justify-between gap-2 text-sm">
                {t("match.quick")}
                {home?.plan === "credits" && (
                  <span className="text-xs font-medium text-muted-foreground">
                    {t("match.cost", { count: home.cost })}
                  </span>
                )}
              </h3>
              <QuickQuestions
                match={match}
                disabled={typing || !ready}
                onAsk={(question) => void send(question)}
              />
            </section>
          </>
        )}

        {thread.length === 0 && !match && (
          <div>
            <h2 className="text-2xl leading-tight">{t("hero.title")}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t("intro")}</p>
          </div>
        )}
        {thread.length === 0 && isSignedIn && ready && (
          <PuntPicksPrompt
            placement={match ? "match" : "punt_ai"}
            fixtureId={match?.id}
            onNavigate={() => setOpen(false)}
          />
        )}

        {!match && ready && <MatchThreads matches={matchThreads(messages)} onOpen={setMatch} />}
        {isSignedIn && ready && home && <Walkthrough />}

        {thread.length === 0 && !match && ready && (
          <PromptList
            prompts={isSignedIn ? prompts : generic}
            loading={isSignedIn && !home && !homeFailed}
            disabled={typing}
            onChoose={choose}
          />
        )}

        {thread.map((message, index) =>
          message.role === "user" ? (
            <div
              key={index}
              className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-pitch px-4 py-3 text-[15px] leading-relaxed text-white dark:bg-pitch-raised"
            >
              {message.text}
            </div>
          ) : (
            <div key={index}>
              <div className="puntr-rise rounded-3xl bg-card p-5 text-base leading-relaxed text-card-foreground">
                {message.own && (
                  <p className="mb-2 text-[13px] text-muted-foreground">{t("mode.own")}</p>
                )}
                {message.notice && (
                  <p className="mb-3 rounded-2xl bg-muted px-4 py-3 text-[13px] text-muted-foreground">
                    {message.notice}
                  </p>
                )}
                <Reveal text={message.text} animate={message.fresh === true} />
                {message.sources && message.sources.length > 0 && (
                  <PuntAiSources
                    sources={message.sources}
                    numbered={message.mode === "live_web"}
                    cost={message.creditsCharged || undefined}
                  />
                )}
                {index === thread.length - 1 &&
                  message.followups &&
                  message.followups.length > 0 && (
                    <div className="mt-3 flex flex-col items-start gap-2">
                      {message.followups.map((followup) => (
                        <button
                          key={followup}
                          type="button"
                          disabled={typing}
                          onClick={() => void send(followup)}
                          className="min-h-11 rounded-2xl bg-surface px-4 py-2 text-left text-sm font-semibold transition-colors hover:bg-mint hover:text-mint-ink"
                        >
                          {followup.replace(/[*#]/g, "")}
                        </button>
                      ))}
                    </div>
                  )}
                {message.retry && index === thread.length - 1 && (
                  <RetryButton
                    disabled={typing}
                    onRetry={() => void send(message.retry as string)}
                  />
                )}
                {message.usageId && (
                  <div className="mt-2 flex justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(message.text).then(() => {
                          setCopiedUsageId(message.usageId ?? null);
                          window.setTimeout(() => setCopiedUsageId(null), 1600);
                        });
                      }}
                      aria-label={t(copiedUsageId === message.usageId ? "action.copied" : "copy")}
                      className="grid size-11 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                    >
                      {copiedUsageId === message.usageId ? (
                        <Check className="size-4 text-primary" />
                      ) : (
                        <Clipboard className="size-4" />
                      )}
                    </button>
                    {message.mode === "live_web" && !message.quiet && (
                      <ShareCardButton
                        answer={message.text}
                        sources={(message.sources ?? []).map((s) => s.domain ?? s.title)}
                      />
                    )}
                    {([1, -1] as const).map((value) => (
                      <button
                        key={value}
                        type="button"
                        aria-label={t(value === 1 ? "rate.up" : "rate.down")}
                        aria-pressed={message.rating === value}
                        onClick={() => rate(message.usageId as string, value)}
                        className={`grid size-11 place-items-center rounded-full ${
                          message.rating === value
                            ? "bg-primary text-primary-foreground"
                            : "text-muted-foreground hover:bg-muted hover:text-foreground"
                        }`}
                      >
                        {value === 1 ? (
                          <ThumbsUp className="size-4" />
                        ) : (
                          <ThumbsDown className="size-4" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
                {message.usageId && message.rating && (
                  <PuntAiRatingReply usageId={message.usageId} rating={message.rating} />
                )}
                {message.sponsorTurn !== undefined &&
                  home?.sponsors === true &&
                  home.plan === "credits" &&
                  !home.quiet &&
                  !home.proCheaper &&
                  home.balance >= home.cost * 2 &&
                  !pending &&
                  !thread.some((m) => m.quiet) && <PuntAiSponsor turn={message.sponsorTurn} />}
              </div>
            </div>
          ),
        )}
        {(() => {
          const last = thread[thread.length - 1];
          if (!home || typing || pending || !last || last.role !== "ai") return null;
          if (!last.usageId) return null;
          return (
            <>
              <PuntAiActions
                key={last.usageId}
                match={match}
                answer={last.text}
                quiet={home.quiet || thread.some((m) => m.quiet)}
                plan={home.plan}
                balance={home.balance}
                proCheaper={home.proCheaper}
                picked={match ? home.pickedFixtureIds.includes(match.id) : false}
                rating={last.rating}
                onLeave={() => setOpen(false)}
              />
              {match && !home.quiet && !thread.some((m) => m.quiet) && (
                <PuntAiDeeper match={match} onLeave={() => setOpen(false)} />
              )}
            </>
          );
        })()}
        {typing && (
          <div className="flex items-center gap-2">
            <PuntAiMark className="size-7 shrink-0" />
            <span className="flex gap-1" aria-hidden="true">
              {[0, 150, 300].map((delay) => (
                <span
                  key={delay}
                  style={{ animationDelay: `${delay}ms` }}
                  className="rounded-xl size-2 animate-pulse bg-primary"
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
        {typing && <ResearchSkeleton />}
        {pending && (
          <div className="rounded-3xl bg-mint p-5 text-base text-mint-ink">
            <p>{t("confirm.body", { cost: pending.cost, balance: pending.balance })}</p>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                className="h-12 flex-1 rounded-2xl bg-primary px-4 text-sm font-bold text-primary-foreground"
                onClick={() => void send(pending.text, true)}
              >
                {t("confirm.yes", { count: pending.cost })}
              </button>
              <button
                type="button"
                className="h-12 rounded-2xl px-4 text-sm font-bold"
                onClick={() => {
                  setInput(pending.text);
                  setPending(null);
                }}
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
          <div className="rounded-2xl bg-card p-5 text-sm">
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
              className="rounded-2xl mt-3 w-full bg-primary px-4 py-3 text-sm font-bold text-primary-foreground disabled:opacity-50"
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

      {match && thread.length > 0 && ready && (
        <div className="flex gap-2 overflow-x-auto bg-surface px-4 pt-2 [scrollbar-width:none]">
          {QUICK_QUESTIONS.map((key) => (
            <button
              key={key}
              type="button"
              disabled={typing}
              onClick={() =>
                void send(t(`match.${key}.question`, { home: match.home, away: match.away }))
              }
              className="min-h-11 shrink-0 rounded-full bg-card px-4 text-sm font-medium hover:text-primary disabled:opacity-50"
            >
              {t(`match.${key}.title`)}
            </button>
          ))}
        </div>
      )}

      <div
        data-vaul-no-drag
        className={`shrink-0 bg-surface px-4 pt-3 ${viewport.keyboardOpen ? "pb-3" : "pb-[max(0.75rem,env(safe-area-inset-bottom))]"}`}
      >
        {!match && thread.length > 0 && ready && prompts.length > 0 && (
          <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
            {prompts.map((prompt) => (
              <button
                key={prompt.id}
                type="button"
                onClick={() => choose(prompt)}
                disabled={typing}
                className="min-h-11 shrink-0 rounded-full bg-card px-4 text-sm font-medium hover:text-primary disabled:opacity-50"
              >
                {t(`prompt.${prompt.key}.title`, prompt.kind === "ask" ? prompt.params : {})}
              </button>
            ))}
          </div>
        )}
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const typed = input.trim();
            if (typed) void send(match ? `${match.home} vs ${match.away}: ${typed}` : typed);
          }}
          className="punt-ai-composer flex items-end gap-2 rounded-[1.75rem] border border-input bg-card py-1.5 pl-5 pr-1.5 focus-within:border-primary"
        >
          <textarea
            ref={composerRef}
            value={input}
            onChange={(event) => {
              setInput(event.target.value);
              event.currentTarget.style.height = "44px";
              event.currentTarget.style.height = `${Math.min(event.currentTarget.scrollHeight, 120)}px`;
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey && !mobile) {
                event.preventDefault();
                const typed = input.trim();
                if (typed) void send(match ? `${match.home} vs ${match.away}: ${typed}` : typed);
              }
            }}
            placeholder={t(match ? "match.placeholder" : "placeholder")}
            aria-label={t(match ? "match.placeholder" : "placeholder")}
            maxLength={1_000}
            disabled={typing || !ready}
            enterKeyHint="send"
            autoComplete="off"
            autoCapitalize="sentences"
            rows={1}
            className="min-h-11 max-h-[120px] min-w-0 flex-1 resize-none overflow-y-auto bg-transparent py-2 text-[16px] leading-6 outline-none placeholder:text-muted-foreground disabled:opacity-60"
          />
          {input.length > 0 && (
            <button
              type="button"
              aria-label={t("clear")}
              onClick={() => {
                setInput("");
                if (composerRef.current) composerRef.current.style.height = "44px";
              }}
              className="mb-1 grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-muted"
            >
              <XCircle className="size-4" />
            </button>
          )}
          <button
            type="submit"
            aria-label={t("send")}
            disabled={typing || !ready || !input.trim()}
            className="grid size-11 shrink-0 place-items-center !rounded-full bg-pitch text-volt transition-opacity disabled:opacity-40"
          >
            <ArrowUp className="size-5" />
          </button>
        </form>
        <p className="mt-2 text-xs text-muted-foreground">
          {t("version", { version: puntAiVersion() })}. {t("disclaimer")} {t("data.short")}{" "}
          <a href="/privacy" className="underline">
            {t("privacy")}
          </a>
        </p>
        <RgNotice variant="compact" className="mt-1" />
      </div>
    </>
  );

  return (
    <div className="punt-ai-experience">
      {!open && (
        <PuntAiNotch
          onOpen={() => {
            setMatch(puntAiPageMatch());
            setOpen(true);
          }}
        />
      )}

      {sheet ? (
        <Drawer.Root open={open} onOpenChange={setOpen} repositionInputs={false}>
          <Drawer.Portal>
            <Drawer.Overlay className="fixed inset-0 z-50 bg-ink/50" />
            <Drawer.Content
              aria-describedby={undefined}
              className="fixed inset-x-0 bottom-0 z-50 flex max-h-full flex-col outline-none"
            >
              <Drawer.Title className="sr-only">PUNT AI</Drawer.Title>
              <div
                className="flex min-h-0 flex-col overflow-hidden rounded-t-[1.75rem] bg-surface"
                style={{
                  height:
                    viewport.keyboardOpen && viewport.height ? `${viewport.height}px` : "94dvh",
                  maxHeight:
                    viewport.keyboardOpen && viewport.height ? `${viewport.height}px` : "100dvh",
                }}
              >
                <div className="bg-surface pt-2">
                  <Drawer.Handle className="!bg-muted-foreground/40" />
                </div>
                {chat}
              </div>
            </Drawer.Content>
          </Drawer.Portal>
        </Drawer.Root>
      ) : (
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
                className="fixed right-0 top-0 z-50 flex w-full flex-col border-l border-border bg-background shadow-lift sm:max-w-md lg:max-w-lg"
                style={{ height: viewport.height ? `${viewport.height}px` : "100dvh" }}
              >
                {chat}
              </motion.aside>
            </>
          )}
        </AnimatePresence>
      )}
    </div>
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
            <h3 className="mb-2 text-xs font-bold text-muted-foreground">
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
                    className="group flex w-full items-center gap-3 rounded-2xl bg-card p-3 text-left transition-colors hover:bg-primary-soft disabled:opacity-50"
                  >
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-mint text-mint-ink">
                      <Icon className="size-4" />
                    </span>
                    <span className="min-w-0 text-sm font-semibold leading-snug">
                      {t(`prompt.${prompt.key}.title`, prompt.kind === "ask" ? prompt.params : {})}
                    </span>
                  </button>
                );
              })}{" "}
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
  match,
  className,
  onOpen,
}: {
  question?: string;
  match?: PuntAiMatch;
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
        openPuntAi(question, false, match);
      }}
    >
      <PuntAiMark className="size-4" />
      {t(question || match ? "ask" : "menu")}
    </button>
  );
}
