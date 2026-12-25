import { DiscountCodeField } from "@/components/discount-code-field";
import { createFileRoute, Link } from "@tanstack/react-router";
import { keepQuestion, keptQuestion, readReturn } from "@/lib/topup";
import { DiscoverCta } from "@/components/growth/discover-cta";
import { Coins, Crown } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { RequireMember } from "@/components/account-gate";
import { AppShell, PageHeading } from "@/components/layout/app-shell";
import { WalletCards } from "@/components/fantasy-arena/cards/card-shelf";
import { AutoTopupPanel } from "@/components/auto-topup-panel";
import { BillingHistory } from "@/components/billing-history";
import { LaunchGate } from "@/components/launch-gate";
import { PlanLimits } from "@/components/plan-limits";
import { PlanPanel } from "@/components/plan-panel";
import { PRO_CREDITS } from "@/lib/plan-catalog";
import { openPuntAi } from "@/lib/punt-ai-events";
import { analytics } from "@/lib/analytics";
import { Spotlight, TickNumber } from "@/components/motion/kit";
import { RgNotice } from "@/components/rg-notice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAsync } from "@/hooks/use-async";
import { formatDate, formatDateTime, money } from "@/lib/format";
import { PAID_FEATURES_AT, usePhase } from "@/lib/phase";
import { PACKS } from "@/lib/economics";
import {
  cancelProSubscription,
  getPaymentsStatus,
  getProStatus,
  startCreditPurchase,
  startProSubscription,
} from "@/lib/payments.functions";
import { headT } from "@/lib/i18n/head";
import { postToPayfast } from "@/lib/payfast-form";
import {
  fetchWallet,
  fetchWalletHistory,
  sendableNow,
  sendPoints,
  type Wallet,
} from "@/lib/wallet";

export const Route = createFileRoute("/wallet")({
  head: ({ match }) => {
    const t = headT(match.context.locale, "wallet");
    return { meta: [{ title: t("meta.title") }, { name: "robots", content: "noindex, nofollow" }] };
  },
  component: WalletPage,
});

function WalletPage() {
  const { t } = useTranslation("wallet");
  return (
    <AppShell>
      <PageHeading art="coins" title={t("title")} subtitle={t("subtitle")} />
      <RequireMember>
        {() => (
          <LaunchGate feature={t("title")}>
            <WalletBody />
          </LaunchGate>
        )}
      </RequireMember>
      <div className="mt-8">
        <RgNotice />
      </div>
    </AppShell>
  );
}

function WalletBody() {
  const { t } = useTranslation("wallet");
  const { paidLive } = usePhase();
  const [nonce, setNonce] = useState(0);
  const wallet = useAsync(() => fetchWallet(), [nonce]);
  const history = useAsync(() => fetchWalletHistory(50), [nonce]);
  const w = wallet.data;
  const refresh = () => setNonce((n) => n + 1);

  if (wallet.loading && !w)
    return <div className="h-40 animate-pulse rounded-lg bg-muted" aria-hidden />;
  if (wallet.failed || !w) return <p className="text-sm text-destructive">{t("error")}</p>;

  return (
    <div className="space-y-6">
      <PaymentReturn onRefresh={refresh} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Spotlight className="card-surface p-5">
          <p className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
            <span className="grid size-6 place-items-center rounded-md bg-primary-soft text-primary">
              <Crown className="size-3.5" aria-hidden />
            </span>
            {t("points.label")}
          </p>
          <p className="mt-2 font-display text-4xl font-bold">
            <TickNumber value={w.points} />
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("points.transferable", { count: w.pointsTransferable })}
          </p>
          <p className="mt-3 text-xs text-muted-foreground">{t("points.note")}</p>
        </Spotlight>
        <Spotlight className="card-surface p-5">
          <p className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
            <span className="grid size-6 place-items-center rounded-md bg-primary-soft text-primary">
              <Coins className="size-3.5" aria-hidden />
            </span>
            {t("credits.label")}
          </p>
          <p className="mt-2 font-display text-4xl font-bold">
            <TickNumber value={w.credits} />
          </p>
          {paidLive ? (
            <>
              <p className="mt-1 text-sm text-muted-foreground">
                {t(`credits.plan.${w.accountType}`, { defaultValue: w.accountType })}
              </p>
              <p className="mt-3 text-xs text-muted-foreground">{t("credits.note")}</p>
            </>
          ) : (
            <>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <span className="rounded-full bg-primary-soft px-2 py-0.5 text-xs font-semibold text-primary">
                  {t("credits.pendingBadge")}
                </span>
                {t("credits.pendingPlan", { date: formatDate(PAID_FEATURES_AT) })}
              </p>
              <p className="mt-3 text-xs text-muted-foreground">
                {t("credits.pendingNote", { date: formatDate(PAID_FEATURES_AT) })}
              </p>
            </>
          )}
          <BuyCredits />
        </Spotlight>
      </div>

      <WalletCards />

      <ProPanel />

      <AutoTopupPanel onChanged={refresh} />

      <SendForm wallet={w} onSent={refresh} />

      <BillingHistory />

      <DiscoverCta placement="wallet" />

      <PlanLimits full usage />

      <section className="card-surface p-5">
        <h2 className="font-display text-lg font-bold">{t("history.title")}</h2>
        {history.loading ? (
          <div className="mt-3 h-24 animate-pulse rounded-lg bg-muted" aria-hidden />
        ) : (history.data ?? []).length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">{t("history.empty")}</p>
        ) : (
          <ul className="mt-3 divide-y divide-border text-sm">
            {(history.data ?? []).map((e, i) => (
              <li
                key={`${e.at}-${i}`}
                className="flex flex-wrap items-baseline justify-between gap-2 py-2"
              >
                <span>
                  <span className="font-medium">{e.description}</span>{" "}
                  <span className="text-xs text-muted-foreground">{formatDateTime(e.at)}</span>
                </span>
                <span
                  className={`font-semibold tnum ${e.amount < 0 ? "text-destructive" : "text-primary"}`}
                >
                  {e.amount > 0 ? "+" : ""}
                  {e.amount} {t(`history.unit.${e.currency}`)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/** What a member sees on the way back from PayFast. Credits and Pro are only granted by PayFast's notification. */
function PaymentReturn({ onRefresh }: { onRefresh: () => void }) {
  const { t } = useTranslation("wallet");
  const [state, setState] = useState<"success" | "pro" | "cancelled" | null>(null);
  const refresh = useRef(onRefresh);
  refresh.current = onRefresh;

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const payment = q.get("payment");
    const pro = q.get("pro");
    if (payment === "cancelled" || pro === "cancelled") return setState("cancelled");
    if (payment !== "success" && pro !== "success") return;
    setState(pro === "success" ? "pro" : "success");
    // The notification usually arrives within seconds: re-read the balance a few times.
    const timers = [5_000, 15_000, 45_000].map((ms) => setTimeout(() => refresh.current(), ms));
    return () => timers.forEach(clearTimeout);
  }, []);

  if (!state) return null;
  const waiting = state === "cancelled" ? null : keptQuestion();
  return (
    <div role="status" className="rounded-2xl bg-mint p-4 text-sm text-mint-ink">
      {t(`return.${state}`)}
      {waiting && (
        <Button
          size="lg"
          className="mt-3 w-full"
          onClick={() => {
            keepQuestion(null);
            openPuntAi(waiting.text, true, waiting.match);
          }}
        >
          {t("topUp.first.ask")}
        </Button>
      )}
      {state === "success" && readReturn() ? (
        <a href={readReturn()!} className="ml-2 font-semibold text-primary underline">
          {t("topUp.back")}
        </a>
      ) : null}
    </div>
  );
}

function SendForm({ wallet: w, onSent }: { wallet: Wallet; onSent: () => void }) {
  const { t } = useTranslation("wallet");
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const max = sendableNow(w);
  const points = Number(amount);
  const valid =
    to.trim().length >= 3 && Number.isInteger(points) && points >= w.limits.min && points <= max;

  async function send() {
    setBusy(true);
    try {
      const r = await sendPoints(to, points, note);
      if (!r.ok) {
        toast.error(t(`send.errors.${r.error}`));
        return;
      }
      analytics.walletTransferCompleted();
      toast.success(t("send.done", { count: points, to: to.replace(/^@/, "") }));
      setTo("");
      setAmount("");
      setNote("");
      setConfirm(false);
      onSent();
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card-surface p-5">
      <h2 className="font-display text-lg font-bold">{t("send.title")}</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {t("send.limits", {
          min: w.limits.min,
          max: w.limits.max,
          daily: w.limits.daily,
          monthly: w.limits.monthly,
          days: w.limits.minAccountDays,
          hold: w.limits.holdDays,
        })}
      </p>
      <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_8rem]">
        <Input
          placeholder={t("send.to")}
          value={to}
          onChange={(e) => {
            setTo(e.target.value);
            setConfirm(false);
          }}
          aria-label={t("send.to")}
        />
        <Input
          inputMode="numeric"
          placeholder={t("send.amount")}
          value={amount}
          onChange={(e) => {
            setAmount(e.target.value.replace(/\D/g, ""));
            setConfirm(false);
          }}
          aria-label={t("send.amount")}
        />
      </div>
      <Input
        className="mt-2"
        placeholder={t("send.note")}
        maxLength={140}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        aria-label={t("send.note")}
      />
      <p className="mt-2 text-xs text-muted-foreground">{t("send.max", { count: max })}</p>
      {!confirm ? (
        <Button className="mt-3" disabled={!valid || busy} onClick={() => setConfirm(true)}>
          {t("send.review")}
        </Button>
      ) : (
        <div className="mt-3 rounded-lg border border-border bg-muted/50 p-3 text-sm">
          <p>{t("send.confirm", { count: points, to: to.trim().replace(/^@/, "") })}</p>
          <div className="mt-2 flex gap-2">
            <Button disabled={busy} onClick={() => void send()}>
              {t("send.confirmButton")}
            </Button>
            <Button variant="outline" disabled={busy} onClick={() => setConfirm(false)}>
              {t("send.cancel")}
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}

/** Credit packs. Shown as "from launch" until payments are switched on server-side. */
/** Puntr Pro: subscribe (PayFast monthly), or see the month's credits, the renewal date and cancel. */
function ProPanel() {
  const { t } = useTranslation("wallet");
  const [nonce, setNonce] = useState(0);
  const pro = useAsync(() => getProStatus(), [nonce]);
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState("");
  const p = pro.data;
  if (!p || (!p.available && !p.hasPro)) return null;

  async function subscribe() {
    setBusy(true);
    try {
      const r = await startProSubscription({ data: { code } });
      if (!r.ok) {
        toast.error(
          t(
            r.error === "already_pro"
              ? "pro.already"
              : r.error === "not_eligible"
                ? "credits.notEligible"
                : r.error.startsWith("code_")
                  ? `pro.${r.error}`
                  : "pro.error",
          ),
        );
        setBusy(false);
        return;
      }
      analytics.subscriptionCheckoutStarted();
      analytics.paymentInitiated("pro_subscription", "payfast");
      postToPayfast(r.action, r.fields);
    } catch (err) {
      console.error("start pro failed", err);
      toast.error(t("pro.error"));
      setBusy(false);
    }
  }

  async function cancel() {
    if (!window.confirm(t("pro.cancelConfirm"))) return;
    setBusy(true);
    try {
      const r = await cancelProSubscription();
      if (r.ok) {
        analytics.subscriptionCancelled();
        toast.success(t("pro.cancelled"));
        setNonce((n) => n + 1);
      } else toast.error(t("pro.cancelError"));
    } catch {
      toast.error(t("pro.cancelError"));
    } finally {
      setBusy(false);
    }
  }

  const sub = p.subscription;
  const status = sub
    ? sub.cancelRequested
      ? t("pro.endsOn", { date: sub.currentPeriodEnd ? formatDate(sub.currentPeriodEnd) : "-" })
      : sub.status === "past_due"
        ? t("pro.pastDue")
        : t("pro.renewsOn", { date: sub.currentPeriodEnd ? formatDate(sub.currentPeriodEnd) : "-" })
    : p.hasPro
      ? t("pro.included")
      : t("pro.pitch", { count: PRO_CREDITS, price: money(p.price) });

  if (p.hasPro)
    return (
      <section aria-label={t("pro.title")} className="space-y-3">
        <PlanPanel
          nonce={nonce}
          footer={
            sub && !sub.cancelRequested ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void cancel()}
                className="flex min-h-14 w-full items-center text-left text-base font-semibold disabled:opacity-50"
              >
                {t("pro.cancel")}
              </button>
            ) : undefined
          }
        />
        <p className="px-1 text-sm text-muted-foreground">
          {status} {t("pro.adFree")} {t("pro.terms")}
        </p>
      </section>
    );

  return (
    <section className="card-surface p-5">
      <h2 className="font-display text-lg font-bold">{t("pro.title")}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{status}</p>
      {!sub && p.available && (
        <>
          <DiscountCodeField value={code} onChange={setCode} />
          <Button
            size="lg"
            className="mt-3 w-full"
            disabled={busy}
            onClick={() => void subscribe()}
          >
            {t("pro.subscribe", { price: money(p.price) })}
          </Button>
        </>
      )}
      <p className="mt-3 text-xs text-muted-foreground">{t("pro.terms")}</p>
    </section>
  );
}

function BuyCredits() {
  const { t } = useTranslation("wallet");
  const status = useAsync(() => getPaymentsStatus(), []);
  const [busy, setBusy] = useState<string | null>(null);

  if (!status.data?.enabled)
    return (
      <Button className="mt-3" size="sm" variant="outline" disabled>
        {t("credits.buy")}
      </Button>
    );

  async function buy(pack: string) {
    setBusy(pack);
    try {
      const r = await startCreditPurchase({ data: { pack } });
      if (!r.ok) {
        toast.error(t(r.error === "not_eligible" ? "credits.notEligible" : "credits.buyError"));
        setBusy(null);
        return;
      }
      analytics.paymentInitiated("credit_pack", "payfast");
      postToPayfast(r.action, r.fields);
    } catch (err) {
      console.error("start purchase failed", err);
      toast.error(t("credits.buyError"));
      setBusy(null);
    }
  }

  return (
    <div className="mt-3 space-y-2">
      <p className="text-xs font-semibold text-muted-foreground">{t("credits.packs")}</p>
      <ul className="space-y-2">
        {PACKS.map((p) => (
          <li key={p.name} className="flex items-center justify-between gap-3 text-sm">
            <span className="tnum">
              {t(`packs.${p.name}`, { count: p.credits })} · {money(p.price)}
            </span>
            <Button size="sm" disabled={busy !== null} onClick={() => void buy(p.name)}>
              {t("credits.buyPack")}
            </Button>
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">{t("credits.payfastNote")}</p>
      <p className="text-xs text-muted-foreground">
        {t("credits.refundNotice")}{" "}
        <Link to="/refunds" className="text-primary underline">
          {t("credits.refundLink")}
        </Link>
      </p>
    </div>
  );
}
