import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { RgNotice } from "@/components/rg-notice";
import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { fetchAllowance, type Allowance } from "@/lib/allowance";
import { analytics, trackEvent } from "@/lib/analytics";
import { PACKS, PRO_MONTHLY_PRICE } from "@/lib/economics";
import { formatDate, money } from "@/lib/format";
import { postToPayfast } from "@/lib/payfast-form";
import {
  getPaymentsStatus,
  startCreditPurchase,
  startProSubscription,
} from "@/lib/payments.functions";
import { PRO_CREDITS } from "@/lib/plan-catalog";
import { openPuntAi } from "@/lib/punt-ai-events";
import {
  keepQuestion,
  packFor,
  rememberReturn,
  TOPUP_EVENT,
  TOPUP_USES,
  type TopUpRequest,
} from "@/lib/topup";

const option = (on: boolean) =>
  `rounded-2xl border-2 bg-card text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
    on ? "border-primary bg-mint text-mint-ink" : "border-transparent hover:border-primary/40"
  }`;

/**
 * The one place credits run out. A Pro member sees what this month's credits did and the packs; everyone else sees
 * the packs and Pro side by side, each with its price per use. Every price is shown, nothing counts down, and "not
 * now" always keeps what the member was doing.
 */
export function TopUpDrawer() {
  const { t } = useTranslation("wallet");
  const { t: tp } = useTranslation("plans");
  const { user } = useSession();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [request, setRequest] = useState<TopUpRequest | null>(null);
  const [choice, setChoice] = useState<string>("matchday");
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [allowance, setAllowance] = useState<Allowance | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const open = (event: Event) => {
      const detail = (event as CustomEvent<TopUpRequest>).detail;
      setRequest(detail);
      setChoice(detail.pack ?? (detail.need ? packFor(detail.need) : "matchday"));
      setBusy(false);
      setAllowance(null);
      trackEvent("topup_drawer_opened", { placement: detail.placement });
      void getPaymentsStatus()
        .then((s) => setEnabled(s.enabled))
        .catch(() => setEnabled(false));
      void fetchAllowance()
        .then((a) => {
          setAllowance(a);
          // First-time buyers start on the middle pack; the smallest that covers it when Pro has run out.
          if (detail.pack) return;
          if (!a.plan && detail.use) setChoice("matchday");
          else if (a.plan && !detail.need) setChoice(packFor());
        })
        .catch(() => undefined);
    };
    window.addEventListener(TOPUP_EVENT, open);
    return () => window.removeEventListener(TOPUP_EVENT, open);
  }, []);

  const use = request?.use;
  const cost = use ? TOPUP_USES[use] : 2;
  const spent = Boolean(allowance?.plan && allowance.left < cost);
  const reset = allowance?.resetsAt ? formatDate(allowance.resetsAt) : null;
  const pro = choice === "pro";
  const price = money(pro ? PRO_MONTHLY_PRICE : (PACKS.find((p) => p.name === choice)?.price ?? 0));
  const uses = (credits: number) =>
    t(`topUp.per.${use ?? "answer"}`, { count: Math.floor(credits / cost) });
  const each = (rand: number, credits: number) =>
    t("topUp.each", { price: money(rand / Math.floor(credits / cost)) });

  const close = () => setRequest(null);
  const notNow = () => {
    const waiting = request?.question;
    close();
    if (waiting) window.setTimeout(() => openPuntAi(waiting.text, false, waiting.match), 250);
  };

  async function pay() {
    setBusy(true);
    try {
      const r = pro
        ? await startProSubscription({ data: { code: "" } })
        : await startCreditPurchase({ data: { pack: choice } });
      if (!r.ok) {
        toast.error(
          t(
            r.error === "not_eligible"
              ? "credits.notEligible"
              : pro
                ? "pro.error"
                : "credits.buyError",
          ),
        );
        setBusy(false);
        return;
      }
      trackEvent("topup_checkout_started", { placement: request?.placement, plan: choice });
      if (pro) analytics.subscriptionCheckoutStarted();
      analytics.paymentInitiated(pro ? "pro_subscription" : "credit_pack", "payfast");
      keepQuestion(request?.question ?? null);
      rememberReturn(path);
      postToPayfast(r.action, r.fields);
    } catch (err) {
      console.error("top-up failed", err);
      toast.error(t(pro ? "pro.error" : "credits.buyError"));
      setBusy(false);
    }
  }

  const title = spent
    ? t("topUp.spent.title", { count: allowance?.allowance ?? 0 })
    : request?.question
      ? t("topUp.first.title")
      : t("topUp.title");
  const body = spent
    ? t("topUp.spent.body", { count: allowance?.allowance ?? 0, date: reset ?? "" })
    : request?.question
      ? t("topUp.first.body", { cost, balance: allowance?.balance ?? 0 })
      : request?.need
        ? t("topUp.need", { count: request.need })
        : t("topUp.body");

  return (
    <Drawer open={request !== null} onOpenChange={(o) => !o && close()}>
      <DrawerContent className="z-[80] max-h-[94dvh] border-0 bg-surface">
        <div className="mx-auto w-full max-w-md space-y-4 overflow-y-auto px-4 pb-6">
          <DrawerHeader className="px-1 pb-0 text-left">
            <DrawerTitle className="font-display text-2xl font-extrabold leading-tight">
              {title}
            </DrawerTitle>
            <DrawerDescription className="text-base leading-relaxed text-foreground/80">
              {body}
            </DrawerDescription>
          </DrawerHeader>
          {!user ? (
            <Button asChild size="lg" className="w-full">
              <Link to="/join" search={{ mode: "signin" } as never} onClick={close}>
                {t("topUp.signIn")}
              </Link>
            </Button>
          ) : enabled === false ? (
            <p className="px-1 text-sm text-muted-foreground">{t("topUp.unavailable")}</p>
          ) : (
            <>
              {spent && allowance && allowance.used.length > 0 && (
                <section className="rounded-2xl bg-mint p-4 text-mint-ink">
                  <h3 className="text-sm font-bold">{t("topUp.spent.got")}</h3>
                  <dl className="mt-2 grid grid-cols-3 gap-2">
                    {[...allowance.used]
                      .sort((a, b) => b.credits - a.credits)
                      .slice(0, 3)
                      .map((u) => (
                        <div key={u.feature} className="flex flex-col-reverse justify-end">
                          <dt className="text-[13px] leading-snug">
                            {tp(`use.${u.feature}`, { count: u.uses })
                              .replace(String(u.uses), "")
                              .trim()}
                          </dt>
                          <dd className="font-display text-2xl font-extrabold tnum">{u.uses}</dd>
                        </div>
                      ))}
                  </dl>
                </section>
              )}

              {spent ? (
                <fieldset>
                  <legend className="px-1 pb-2 text-base font-bold">{t("topUp.spent.need")}</legend>
                  <div className="grid grid-cols-3 gap-2">
                    {PACKS.map((p) => (
                      <button
                        key={p.name}
                        type="button"
                        aria-pressed={choice === p.name}
                        onClick={() => setChoice(p.name)}
                        className={`${option(choice === p.name)} flex min-h-28 flex-col items-center justify-center gap-1 px-1 !text-center`}
                      >
                        <b className="font-display text-2xl font-extrabold tnum">
                          {money(p.price)}
                        </b>
                        <span className="text-sm font-semibold tnum">
                          {t("topUp.credits", { count: p.credits })}
                        </span>
                        <span className="text-[13px] opacity-75">{uses(p.credits)}</span>
                      </button>
                    ))}
                  </div>
                  <p className="mt-3 px-1 text-sm leading-relaxed text-muted-foreground">
                    {t("topUp.spent.order")}
                  </p>
                </fieldset>
              ) : (
                <fieldset className="space-y-2.5">
                  <legend className="sr-only">{t("credits.packs")}</legend>
                  {[
                    ...PACKS.map((p) => ({
                      key: p.name as string,
                      name: t("topUp.credits", { count: p.credits }),
                      gets: uses(p.credits),
                      rand: p.price as number,
                      credits: p.credits as number,
                    })),
                    ...(allowance?.plan
                      ? []
                      : [
                          {
                            key: "pro",
                            name: t("pro.title"),
                            gets: t("topUp.proGets", {
                              credits: PRO_CREDITS,
                              uses: uses(PRO_CREDITS),
                            }),
                            rand: PRO_MONTHLY_PRICE as number,
                            credits: PRO_CREDITS as number,
                          },
                        ]),
                  ].map((o) => (
                    <button
                      key={o.key}
                      type="button"
                      aria-pressed={choice === o.key}
                      onClick={() => setChoice(o.key)}
                      className={`${option(choice === o.key)} grid min-h-20 w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3`}
                    >
                      <span>
                        <b className="block text-base">{o.name}</b>
                        <span className="block text-sm leading-snug opacity-80">{o.gets}</span>
                      </span>
                      <span className="text-right">
                        <b className="block font-display text-2xl font-extrabold tnum">
                          {money(o.rand)}
                        </b>
                        <span className="block text-[13px] opacity-75 tnum">
                          {each(o.rand, o.credits)}
                        </span>
                      </span>
                    </button>
                  ))}
                  <p className="rounded-2xl bg-card p-4 text-sm leading-relaxed">
                    {t(pro ? "topUp.notePro" : "topUp.notePack")}
                  </p>
                </fieldset>
              )}

              <div className="space-y-1">
                <Button
                  size="lg"
                  className="w-full"
                  disabled={busy || enabled === null}
                  onClick={() => void pay()}
                >
                  {pro ? t("topUp.startPro", { price }) : t("topUp.payPrice", { price })}
                </Button>
                <Button variant="ghost" className="h-12 w-full" onClick={notNow}>
                  {request?.question
                    ? t("topUp.first.later")
                    : spent && reset
                      ? t("topUp.spent.wait", { date: reset })
                      : t("topUp.later")}
                </Button>
              </div>
              <p className="text-center text-xs leading-relaxed text-muted-foreground">
                {t("topUp.fine")}{" "}
                <Link to="/refunds" className="text-primary underline" onClick={close}>
                  {t("credits.refundLink")}
                </Link>
              </p>
            </>
          )}
          <RgNotice variant="compact" />
        </div>
      </DrawerContent>
    </Drawer>
  );
}
