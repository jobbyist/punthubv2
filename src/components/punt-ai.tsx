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
import { TeamLogo } from "@/components/team-logo";
import { PuntAiRatingReply } from "@/components/punt-ai-rating-reply";
import { PuntAiSponsor } from "@/components/punt-ai-sponsor";
import { sponsorFollows } from "@/lib/punt-ai-actions";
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
  trackPuntAiUpgradeClick,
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
  upgrade?: boolean;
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
  const [snap, setSnap] = useState<number | string | null>(0.94);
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
      const {
        question,
        send: sendNow,
        match: about,
      } = (event as CustomEvent<PuntAiOpenDetail>).detail ?? {};
      setMatch(about ?? null);
      setSnap(0.94);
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
          if (result.balance !== null) {
            const balance = result.balance;
            setHome((current) => (current ? { ...current, balance } : current));
          }
        } else if (result.code === "confirm_required" && "cost" in result) {
          setPending({ text, cost: result.cost, balance: result.balance });
        } else if (result.code === "upgrade_required" && "cost" in result) {
          say({
            role: "ai",
            text: t("upgrade.body", { cost: result.cost, balance: result.balance }),
            upgrade: true,
          });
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

  // All mobile PUNT AI sessions use the Vaul bottom sheet, including general chat.
  const sheet = mobile;

  const prompts = home?.prompts ?? [];
  const needsNotice = isSignedIn && home !== null && !home.noticeAccepted;
  const ready = !isSignedIn || home?.noticeAccepted === true;
  const generic: PuntAiPrompt[] = [{ id: "how", kind: "ask", key: "howLock", params: {} }];

  const chat = (
    <>
      <header
        className={`punt-ai-header border-b border-border bg-card px-4 pb-3 text-foreground ${sheet ? "pt-2" : "pt-[max(1rem,env(safe-area-inset-top))]"}`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-3">
            <PuntAiLogo />
            <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-2.5 py-1 text-[10px] font-semibold text-primary">
              <span className="size-1.5 animate-pulse rounded-full bg-primary" />
              PUNT AI v{puntAiVersion()} · Live Sports Intelligence
            </span>
          </div>
          <div className="flex">
            {isSignedIn && (
              <button
                type="button"
                onClick={loadHome}
                disabled={syncing}
                aria-label={t("refresh")}
                title={t("refresh")}
                className="grid size-10 place-items-center rounded-xl text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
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
            {t("version", { version: puntAiVersion() })}
          </span>
          {home && (
            <button
              type="button"
              onClick={() => {
                if (home.plan === "credits") {
                  setOpen(false);
                  openTopUp({ placement: "punt_ai", need: home.cost });
                } else {
                  setOpen(false);
                  void navigate({ to: "/pricing" });
                }
              }}
              className="tnum inline-flex items-center gap-1.5 rounded-full border border-border bg-muted px-3 py-1 font-bold text-foreground transition-colors hover:border-primary hover:text-primary"
              aria-label={home.plan === "credits" ? "Top up PUNT AI credits" : "View PUNT AI plans"}
            >
              {home.plan === "credits"
                ? "⚡ " + t("plan.credits", { count: home.balance })
                : "⭐ " + t(`plan.${home.plan}`)}
            </button>
          )}
        </div>
        {match && (
          <div className="mt-2 flex items-center gap-2 rounded-xl border border-border bg-muted/60 py-2 pl-3 pr-1 text-xs">
            <span className="shrink-0 rounded-full bg-primary/10 px-2 py-1 font-bold text-primary">
              {match.competition}
            </span>
            <span className="flex min-w-0 flex-1 items-center justify-center gap-2 truncate text-foreground">
              <TeamLogo team={match.home} size="sm" className="size-6" />
              <span className="truncate">{match.home}</span>
              <span className="shrink-0 text-[10px] font-bold uppercase text-muted-foreground">
                vs
              </span>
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
        className="punt-ai-transcript min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain bg-muted/40 px-4 py-4"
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
                  <span className="text-[11px] font-medium text-muted-foreground">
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
              className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-sm bg-primary px-4 py-3 text-sm leading-relaxed text-primary-foreground"
            >
              {message.text}
            </div>
          ) : (
            <div key={index} className="flex items-start gap-2">
              <PuntAiMark className="mt-1 size-7 shrink-0" />
              <div className="min-w-0 flex-1 rounded-2xl border border-border bg-card p-4 text-sm leading-relaxed text-card-foreground shadow-sm">
                {(message.mode || message.own) && (
                  <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.12em] text-primary">
                    {message.own
                      ? t("mode.own")
                      : t(message.mode === "live_web" ? "mode.live" : "mode.internal")}
                    {message.creditsCharged
                      ? ` · ${t("charged", { count: message.creditsCharged })}`
                      : ""}{" "}
                  </p>
                )}
                {message.notice && (
                  <p className="mb-2 border border-border bg-muted px-3 py-2 text-xs text-muted-foreground">
                    {message.notice}
                  </p>
                )}
                {message.usageId && message.mode === "live_web" && !message.quiet && (
                  <p className="mb-2 inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-semibold text-primary">
                    <ShieldCheck className="size-3" /> PUNT AI Verified · Real-Time Web &amp; PSL
                    Data
                  </p>
                )}
                <Reveal text={message.text} animate={message.fresh === true} />
                {message.usageId && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3">
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(message.text).then(() => {
                          setCopiedUsageId(message.usageId ?? null);
                          window.setTimeout(() => setCopiedUsageId(null), 1600);
                        });
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted"
                    >
                      {copiedUsageId === message.usageId ? (
                        <Check className="size-3.5 text-primary" />
                      ) : (
                        <Clipboard className="size-3.5" />
                      )}{" "}
                      {copiedUsageId === message.usageId ? "Copied" : "Copy Analysis"}
                    </button>
                  </div>
                )}
                {message.upgrade && (
                  <button
                    type="button"
                    className="mr-2 mt-3 border border-primary px-4 py-2 text-xs font-bold text-primary hover:bg-primary-soft"
                    onClick={() => {
                      setOpen(false);
                      openTopUp({ placement: "punt_ai", need: home?.cost });
                    }}
                  >
                    {t("topUp.open", { ns: "wallet" })}
                  </button>
                )}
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
                  <PuntAiSources sources={message.sources} numbered={message.mode === "live_web"} />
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
                          className="border border-primary px-3 py-2 text-left text-xs font-semibold hover:bg-primary hover:text-primary-foreground"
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
                  <div className="mt-3 flex justify-end gap-2">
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
                {message.sponsorTurn !== undefined &&
                  home?.sponsors === true &&
                  home.plan === "credits" &&
                  !home.quiet &&
                  !home.proCheaper &&
                  home.balance >= home.cost * 2 &&
                  !pending &&
                  !message.upgrade &&
                  !thread.some((m) => m.quiet) && <PuntAiSponsor turn={message.sponsorTurn} />}
              </div>
            </div>
          ),
        )}
        {(() => {
          const last = thread[thread.length - 1];
          if (!home || typing || pending || !last || last.role !== "ai") return null;
          if (!last.usageId || last.upgrade) return null;
          return (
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
        {typing && <ResearchSkeleton />}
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

      {match && thread.length > 0 && ready && (
        <div className="flex gap-2 overflow-x-auto border-t border-border px-4 pt-3">
          {QUICK_QUESTIONS.map((key) => (
            <button
              key={key}
              type="button"
              disabled={typing}
              onClick={() =>
                void send(t(`match.${key}.question`, { home: match.home, away: match.away }))
              }
              className="shrink-0 border border-border px-3 py-2 text-xs font-medium hover:border-primary hover:text-primary disabled:opacity-50"
            >
              {t(`match.${key}.title`)}
            </button>
          ))}
        </div>
      )}

      <div
        data-vaul-no-drag
        className={`shrink-0 border-t border-border bg-card px-4 pt-3 ${viewport.keyboardOpen ? "pb-3" : "pb-[max(0.75rem,env(safe-area-inset-bottom))]"}`}
      >
        {!match && thread.length > 0 && ready && prompts.length > 0 && (
          <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
            {prompts.map((prompt) => (
              <button
                key={prompt.id}
                type="button"
                onClick={() => choose(prompt)}
                disabled={typing}
                className="shrink-0 border border-border px-3 py-2 text-xs font-medium hover:border-primary hover:text-primary disabled:opacity-50"
              >
                {t(`prompt.${prompt.key}.title`, prompt.kind === "ask" ? prompt.params : {})}
              </button>
            ))}
          </div>
        )}
        <div className="mb-3 flex snap-x snap-mandatory gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {[
            "⚡ Game Plan & Tactics",
            "📊 xG & Goal Expectancy",
            "⚽ BTTS & Clean Sheet Odds",
            "🧠 Head-to-Head Trends",
            "🎯 Consensus Value Pick",
          ].map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={typing || !ready}
              onClick={() =>
                void send(
                  prompt.replace(/^[^ ]+ /, "") +
                    (match
                      ? ` for ${match.home} vs ${match.away}`
                      : " for upcoming football fixtures"),
                )
              }
              className="shrink-0 snap-start rounded-full border border-border bg-muted/50 px-3 py-2 text-xs font-medium transition-colors hover:border-primary hover:text-primary disabled:opacity-50"
            >
              {prompt}
            </button>
          ))}
        </div>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const typed = input.trim();
            if (typed) void send(match ? `${match.home} vs ${match.away}: ${typed}` : typed);
          }}
          className="punt-ai-composer flex items-end gap-2 rounded-2xl border border-border py-1.5 pl-3 pr-1.5 focus-within:border-primary"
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
            onFocus={() => {
              if (sheet) setSnap(0.94);
            }}
            className="min-h-11 max-h-[120px] min-w-0 flex-1 resize-none overflow-y-auto bg-transparent py-2 text-[16px] leading-6 outline-none placeholder:text-muted-foreground disabled:opacity-60 md:text-sm"
          />
          {input.length > 0 && (
            <button
              type="button"
              aria-label="Clear message"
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
            className="mb-0.5 grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground transition-opacity disabled:opacity-40"
          >
            <ArrowUp className="size-5" />
          </button>
        </form>
        {match && (
          <p className="mt-1 text-[11px] text-muted-foreground">
            {t("match.examples", { team: match.home })}
          </p>
        )}
        <p className="mt-2 text-[11px] text-muted-foreground">
          {t("disclaimer")} {t("data.short")}{" "}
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
            setSnap(0.94);
            setOpen(true);
          }}
        />
      )}

      {sheet ? (
        <Drawer.Root
          open={open}
          onOpenChange={setOpen}
          snapPoints={[0.6, 0.94]}
          activeSnapPoint={snap}
          setActiveSnapPoint={setSnap}
          fadeFromIndex={0}
          repositionInputs={false}
        >
          <Drawer.Portal>
            <Drawer.Overlay className="fixed inset-0 z-50 bg-ink/50" />
            <Drawer.Content
              aria-describedby={undefined}
              className="fixed inset-x-0 bottom-0 z-50 flex max-h-full flex-col outline-none"
            >
              <Drawer.Title className="sr-only">PUNT AI</Drawer.Title>
              <div
                className="flex min-h-0 flex-col overflow-hidden rounded-t-2xl bg-background"
                style={{
                  height:
                    viewport.keyboardOpen && viewport.height
                      ? `${viewport.height}px`
                      : `${(typeof snap === "number" ? snap : 0.94) * 100}dvh`,
                  maxHeight:
                    viewport.keyboardOpen && viewport.height ? `${viewport.height}px` : "100dvh",
                }}
              >
                <div className="bg-ink pt-2">
                  <Drawer.Handle className="!bg-ink-foreground/40" />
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
