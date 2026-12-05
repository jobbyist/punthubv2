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
import { analytics, trackEvent } from "@/lib/analytics";
import { PACKS } from "@/lib/economics";
import { money } from "@/lib/format";
import { postToPayfast } from "@/lib/payfast-form";
import { getPaymentsStatus, startCreditPurchase } from "@/lib/payments.functions";
import { packFor, rememberReturn, TOPUP_EVENT, type TopUpRequest } from "@/lib/topup";

export function TopUpDrawer() {
  const { t } = useTranslation("wallet");
  const { user } = useSession();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [request, setRequest] = useState<TopUpRequest | null>(null);
  const [pack, setPack] = useState<string>(packFor());
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const open = (event: Event) => {
      const detail = (event as CustomEvent<TopUpRequest>).detail;
      setRequest(detail);
      setPack(packFor(detail.need));
      setBusy(false);
      trackEvent("topup_drawer_opened", { placement: detail.placement });
      void getPaymentsStatus()
        .then((s) => setEnabled(s.enabled))
        .catch(() => setEnabled(false));
    };
    window.addEventListener(TOPUP_EVENT, open);
    return () => window.removeEventListener(TOPUP_EVENT, open);
  }, []);

  async function pay() {
    setBusy(true);
    try {
      const r = await startCreditPurchase({ data: { pack } });
      if (!r.ok) {
        toast.error(t(r.error === "not_eligible" ? "credits.notEligible" : "credits.buyError"));
        setBusy(false);
        return;
      }
      trackEvent("topup_checkout_started", { placement: request?.placement, plan: pack });
      analytics.paymentInitiated("credit_pack", "payfast");
      rememberReturn(path);
      postToPayfast(r.action, r.fields);
    } catch (err) {
      console.error("top-up failed", err);
      toast.error(t("credits.buyError"));
      setBusy(false);
    }
  }

  return (
    <Drawer open={request !== null} onOpenChange={(o) => !o && setRequest(null)}>
      <DrawerContent className="z-[80]">
        <div className="mx-auto w-full max-w-md space-y-3 overflow-y-auto px-4 pb-6">
          <DrawerHeader className="px-0 text-left">
            <DrawerTitle>{t("topUp.title")}</DrawerTitle>
            <DrawerDescription>
              {request?.need ? t("topUp.need", { count: request.need }) : t("topUp.body")}
            </DrawerDescription>
          </DrawerHeader>
          {!user ? (
            <Button asChild className="w-full">
              <Link
                to="/join"
                search={{ mode: "signin" } as never}
                onClick={() => setRequest(null)}
              >
                {t("topUp.signIn")}
              </Link>
            </Button>
          ) : enabled === false ? (
            <p className="text-sm text-muted-foreground">{t("topUp.unavailable")}</p>
          ) : (
            <>
              <fieldset className="space-y-2">
                <legend className="sr-only">{t("credits.packs")}</legend>
                {PACKS.map((p) => (
                  <label
                    key={p.name}
                    className={`flex min-h-12 cursor-pointer items-center justify-between gap-3 border px-3 text-sm ${
                      pack === p.name ? "border-primary bg-primary-soft" : "border-border"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="topup-pack"
                        checked={pack === p.name}
                        onChange={() => setPack(p.name)}
                        className="accent-primary"
                      />
                      {t(`packs.${p.name}`, { count: p.credits })}
                    </span>
                    <span className="font-semibold tnum">{money(p.price)}</span>
                  </label>
                ))}
              </fieldset>
              <Button
                className="w-full"
                disabled={busy || enabled === null}
                onClick={() => void pay()}
              >
                {t("topUp.pay")}
              </Button>
              <p className="text-xs text-muted-foreground">
                {t("credits.payfastNote")} {t("credits.refundNotice")}{" "}
                <Link
                  to="/refunds"
                  className="text-primary underline"
                  onClick={() => setRequest(null)}
                >
                  {t("credits.refundLink")}
                </Link>
              </p>
            </>
          )}
          <RgNotice />
        </div>
      </DrawerContent>
    </Drawer>
  );
}
