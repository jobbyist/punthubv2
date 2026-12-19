import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import { useAsync } from "@/hooks/use-async";
import { trackEvent } from "@/lib/analytics";
import {
  chooseGiveawayVoucher,
  isGiveawayRetailer,
  loadGiveawayWin,
  type GiveawayRetailer,
} from "@/lib/festive-campaign";
import { money } from "@/lib/format";

/** Shown only to the winner of a monthly Mini-League giveaway: pick the voucher, then see the code once sent. */
export function GiveawayWinCard() {
  const { t, i18n } = useTranslation("leagues");
  const { user } = useSession();
  const [tick, setTick] = useState(0);
  const [busy, setBusy] = useState(false);
  const { data: win } = useAsync(
    () => (user ? loadGiveawayWin() : Promise.resolve(null)),
    [user?.id, tick],
  );
  if (!win) return null;

  const cap = money(win.value_rand);
  const month = new Intl.DateTimeFormat(i18n.language === "af" ? "af" : "en-ZA", {
    month: "long",
    year: "numeric",
    timeZone: "Africa/Johannesburg",
  }).format(new Date(`${win.month_start}T12:00:00+02:00`));
  const options = win.options.filter(isGiveawayRetailer);
  const label = (r: string) => (isGiveawayRetailer(r) ? t(`giveaway.retailer.${r}`) : r);

  async function choose(choice: GiveawayRetailer) {
    setBusy(true);
    try {
      const status = await chooseGiveawayVoucher(win!.draw_id, choice);
      if (status === "saved") {
        trackEvent("giveaway_voucher_chosen", { choice });
        setTick((n) => n + 1);
      } else toast.error(t("giveaway.win.error"));
    } catch {
      toast.error(t("giveaway.win.error"));
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(win!.voucher_code ?? "");
      toast.success(t("giveaway.win.copied"));
    } catch {
      toast.error(t("giveaway.win.error"));
    }
  }

  return (
    <section
      id="giveaway-win"
      className="card-surface mb-8 border-primary p-5 sm:p-6"
      aria-labelledby="giveaway-win-title"
    >
      <p className="text-[10px] font-bold uppercase tracking-[.18em] text-primary">
        {t("giveaway.win.tag")}
      </p>
      <h2 id="giveaway-win-title" className="mt-1 text-lg">
        {t("giveaway.win.title", { month })}
      </h2>

      {win.status === "sent" ? (
        <div className="mt-3">
          <p className="text-sm font-semibold">
            {t("giveaway.win.sent", { cap, voucher: label(win.choice ?? "") })}
          </p>
          {win.voucher_code && (
            <>
              <p className="mt-2 break-all border border-border bg-muted/40 p-3 font-mono text-sm">
                {win.voucher_code}
              </p>
              <Button className="mt-2" size="sm" variant="outline" onClick={copy}>
                {t("giveaway.win.copy")}
              </Button>
            </>
          )}
        </div>
      ) : (
        <div className="mt-3">
          <p className="text-sm text-muted-foreground">
            {win.status === "chosen"
              ? t("giveaway.win.chosen", { cap, voucher: label(win.choice ?? "") })
              : t("giveaway.win.pick", { cap })}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {options.map((o) => (
              <Button
                key={o}
                size="sm"
                variant={win.choice === o ? "default" : "outline"}
                disabled={busy || win.choice === o}
                aria-pressed={win.choice === o}
                onClick={() => choose(o)}
              >
                {label(o)}
              </Button>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">{t("giveaway.win.change")}</p>
        </div>
      )}
      <p className="mt-4 text-xs text-muted-foreground">{t("giveaway.win.terms")}</p>
    </section>
  );
}
