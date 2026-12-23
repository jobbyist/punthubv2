import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useAsync } from "@/hooks/use-async";
import { analytics } from "@/lib/analytics";
import {
  AUTO_TOPUP_CAPS_RAND,
  AUTO_TOPUP_PACKS,
  AUTO_TOPUP_THRESHOLDS,
  type AutoTopupPack,
} from "@/lib/auto-topup";
import { PACKS } from "@/lib/economics";
import { money } from "@/lib/format";
import { postToPayfast } from "@/lib/payfast-form";
import {
  cancelAutoTopup,
  getAutoTopupStatus,
  setAutoTopupPaused,
  startAutoTopup,
} from "@/lib/payments.functions";

const selectClass = "rounded-2xl h-10 w-full border border-input bg-background px-3 text-sm";

/** Auto top-up in the Wallet. Renders nothing until payments and auto top-up are both switched on server-side. */
export function AutoTopupPanel({ onChanged }: { onChanged?: () => void }) {
  const { t } = useTranslation("wallet");
  const [nonce, setNonce] = useState(0);
  const status = useAsync(() => getAutoTopupStatus(), [nonce]);
  const [busy, setBusy] = useState(false);
  const [pack, setPack] = useState<AutoTopupPack>("starter");
  const [threshold, setThreshold] = useState<number>(AUTO_TOPUP_THRESHOLDS[1]);
  const [cap, setCap] = useState<number>(AUTO_TOPUP_CAPS_RAND[1]);
  const [agreed, setAgreed] = useState(false);
  const [returned, setReturned] = useState<"success" | "cancelled" | null>(null);

  useEffect(() => {
    const v = new URLSearchParams(window.location.search).get("topup");
    if (v === "success" || v === "cancelled") setReturned(v);
    if (v !== "success") return;
    // PayFast confirms in the background: re-read a few times.
    const timers = [5_000, 15_000, 45_000].map((ms) =>
      setTimeout(() => {
        setNonce((n) => n + 1);
        onChanged?.();
      }, ms),
    );
    return () => timers.forEach(clearTimeout);
  }, [onChanged]);

  const data = status.data;
  if (!data || (!data.available && !data.setting)) return null;
  const s = data.setting;
  const packInfo = (name: AutoTopupPack) => PACKS.find((p) => p.name === name)!;

  async function start() {
    if (!agreed) return void toast.error(t("autoTopup.agreeFirst"));
    if (cap < packInfo(pack).price) return void toast.error(t("autoTopup.capTooLow"));
    setBusy(true);
    try {
      const r = await startAutoTopup({
        data: { pack, thresholdCredits: threshold, monthlyCapRand: cap, agreed },
      });
      if (!r.ok) {
        toast.error(
          t(
            r.error === "not_eligible"
              ? "credits.notEligible"
              : r.error === "cap_too_low"
                ? "autoTopup.capTooLow"
                : "autoTopup.error",
          ),
        );
        setBusy(false);
        return;
      }
      analytics.paymentInitiated("auto_topup_setup", "payfast");
      postToPayfast(r.action, r.fields);
    } catch (err) {
      console.error("start auto top-up failed", err);
      toast.error(t("autoTopup.error"));
      setBusy(false);
    }
  }

  async function togglePause(paused: boolean) {
    setBusy(true);
    try {
      const r = await setAutoTopupPaused({ data: { paused } });
      if (!r.ok) toast.error(t("autoTopup.resumeError"));
      setNonce((n) => n + 1);
    } finally {
      setBusy(false);
    }
  }

  async function cancel() {
    if (!window.confirm(t("autoTopup.cancelConfirm"))) return;
    setBusy(true);
    try {
      const r = await cancelAutoTopup();
      if (!r.ok && r.error === "payfast") toast.error(t("autoTopup.cancelError"));
      setNonce((n) => n + 1);
    } finally {
      setBusy(false);
    }
  }

  const live = s && s.status !== "cancelled";
  return (
    <section className="card-surface p-5" aria-labelledby="auto-topup-title">
      <div className="flex items-center justify-between gap-3">
        <h2 id="auto-topup-title" className="font-display text-lg font-bold">
          {t("autoTopup.title")}
        </h2>
        {live ? (
          <span className="rounded-full bg-primary-soft px-2 py-0.5 text-xs font-semibold text-primary">
            {t(`autoTopup.${s.status}`)}
          </span>
        ) : null}
      </div>
      {returned ? (
        <p
          role="status"
          className="rounded-2xl mt-3 border border-primary/40 bg-primary-soft/50 p-3 text-sm"
        >
          {t(returned === "success" ? "autoTopup.returnSuccess" : "autoTopup.returnCancelled")}
        </p>
      ) : null}
      {live ? (
        <div className="mt-3 space-y-3 text-sm">
          <p>
            {t("autoTopup.summary", {
              pack: t(`packs.${s.pack}`, { count: packInfo(s.pack).credits }),
              count: s.thresholdCredits,
              cap: money(s.monthlyCapRand),
            })}
          </p>
          <p className="text-muted-foreground tnum">
            {t("autoTopup.spent", {
              amount: money(data.spentThisMonthRand),
              cap: money(s.monthlyCapRand),
            })}
          </p>
          {s.status === "paused" && s.pauseReason ? (
            <p className="text-muted-foreground">
              <span className="font-semibold">{t("autoTopup.pause.label")}: </span>
              {t(`autoTopup.pause.${s.pauseReason}`, { defaultValue: t("autoTopup.pause.member") })}
            </p>
          ) : null}
          <p className="text-xs text-muted-foreground">{t("autoTopup.notice")}</p>
          <div className="flex flex-wrap gap-2">
            {s.status === "active" ? (
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => void togglePause(true)}
              >
                {t("autoTopup.pauseButton")}
              </Button>
            ) : s.status === "paused" ? (
              <Button size="sm" disabled={busy} onClick={() => void togglePause(false)}>
                {t("autoTopup.resumeButton")}
              </Button>
            ) : null}
            <Button size="sm" variant="outline" disabled={busy} onClick={() => void cancel()}>
              {t("autoTopup.cancelButton")}
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-3 space-y-3 text-sm">
          <p className="text-muted-foreground">{t("autoTopup.intro")}</p>
          <label className="block space-y-1">
            <span className="font-medium">{t("autoTopup.pack")}</span>
            <select
              className={selectClass}
              value={pack}
              onChange={(e) => setPack(e.target.value as AutoTopupPack)}
            >
              {AUTO_TOPUP_PACKS.map((name) => (
                <option key={name} value={name}>
                  {t(`packs.${name}`, { count: packInfo(name).credits })} ·{" "}
                  {money(packInfo(name).price)}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="font-medium">{t("autoTopup.threshold")}</span>
            <select
              className={selectClass}
              value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))}
            >
              {AUTO_TOPUP_THRESHOLDS.map((n) => (
                <option key={n} value={n}>
                  {t("autoTopup.thresholdOption", { count: n })}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="font-medium">{t("autoTopup.cap")}</span>
            <select
              className={selectClass}
              value={cap}
              onChange={(e) => setCap(Number(e.target.value))}
            >
              {AUTO_TOPUP_CAPS_RAND.map((n) => (
                <option key={n} value={n}>
                  {t("autoTopup.capOption", { amount: money(n) })}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-start gap-2 text-xs">
            <input
              type="checkbox"
              className="mt-0.5"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
            />
            <span>{t("autoTopup.agree")}</span>
          </label>
          <p className="text-xs text-muted-foreground">{t("autoTopup.startNote")}</p>
          <Button disabled={busy} onClick={() => void start()}>
            {t("autoTopup.start")}
          </Button>
        </div>
      )}
    </section>
  );
}
