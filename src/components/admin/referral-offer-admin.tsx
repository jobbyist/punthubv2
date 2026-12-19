import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAsync } from "@/hooks/use-async";
import { formatDate, formatDateTime } from "@/lib/format";
import {
  adminAddReferralOfferMember,
  adminLoadReferralOffer,
  adminReviewReferralOffer,
  adminSendReferralOfferVoucher,
  type AdminReferralOfferMember,
} from "@/lib/referral-offer";

const panel = "card-surface p-5";

/** "Refer 3 friends" Festive League offer: invited members, their friends, voucher choice, verify and send. */
export function ReferralOfferAdmin() {
  const { t } = useTranslation("admin");
  const [tick, setTick] = useState(0);
  const { data, failed, loading } = useAsync(() => adminLoadReferralOffer(), [tick]);
  const [username, setUsername] = useState("");
  const refresh = () => setTick((n) => n + 1);

  if (loading && !data) return null;
  if (failed)
    return <p className="text-sm text-muted-foreground">{t("referralOffer.loadError")}</p>;
  if (!data) return null;
  const { offer, members } = data;

  async function add() {
    try {
      const status = await adminAddReferralOfferMember(username);
      if (status === "added") {
        toast.success(t("referralOffer.added"));
        setUsername("");
        refresh();
      } else toast.error(t("referralOffer.notFound"));
    } catch {
      toast.error(t("referralOffer.error"));
    }
  }

  return (
    <section className={panel} aria-labelledby="referral-offer-admin">
      <h2 id="referral-offer-admin" className="text-lg">
        {t("referralOffer.title")}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {t("referralOffer.body", {
          target: offer.target,
          months: offer.pro_months,
          ends: formatDateTime(offer.ends_at),
          reward: formatDateTime(offer.reward_at),
        })}
      </p>
      <p className="mt-2 text-xs text-muted-foreground">
        {offer.announced_at
          ? t("referralOffer.announced", { date: formatDateTime(offer.announced_at) })
          : t("referralOffer.notAnnounced")}
      </p>
      <div className="mt-4 space-y-4">
        {members.map((m) => (
          <MemberRow key={m.user_id} m={m} target={offer.target} onChange={refresh} />
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
        <Input
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder={t("referralOffer.addPlaceholder")}
          className="max-w-xs"
          maxLength={40}
        />
        <Button variant="outline" disabled={username.trim().length < 2} onClick={() => void add()}>
          {t("referralOffer.add")}
        </Button>
      </div>
    </section>
  );
}

function MemberRow({
  m,
  target,
  onChange,
}: {
  m: AdminReferralOfferMember;
  target: number;
  onChange: () => void;
}) {
  const { t } = useTranslation("admin");
  const [code, setCode] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const status = m.voucher_sent_at
    ? "sent"
    : m.rejected_at
      ? "rejected"
      : m.verified_at
        ? "verified"
        : m.count >= target || m.unlocked_at
          ? "unlocked"
          : "open";

  async function run(fn: () => Promise<unknown>, ok: string) {
    setBusy(true);
    try {
      await fn();
      toast.success(ok);
      onChange();
    } catch {
      toast.error(t("referralOffer.error"));
    } finally {
      setBusy(false);
    }
  }

  async function send() {
    setBusy(true);
    try {
      const res = await adminSendReferralOfferVoucher(m.user_id, code);
      if (res === "sent") {
        toast.success(t("referralOffer.sentToast", { username: m.username }));
        setCode("");
        onChange();
      } else toast.error(t(`referralOffer.sendError.${res}`, t("referralOffer.error")));
    } catch {
      toast.error(t("referralOffer.error"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="border border-border p-4 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-bold">@{m.username}</p>
        <p className="tnum">
          {t("referralOffer.count", { count: m.count, target })} ·{" "}
          {t(`referralOffer.status.${status}`)}
        </p>
      </div>
      {m.friends.length > 0 ? (
        <ul className="mt-2 text-xs text-muted-foreground">
          {m.friends.map((f) => (
            <li key={f.username}>
              @{f.username} · {formatDate(f.joined_at)} · {t(`referralOffer.via.${f.via}`)}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-xs text-muted-foreground">{t("referralOffer.noFriends")}</p>
      )}
      <p className="mt-2 text-xs">
        {m.choice
          ? t("referralOffer.choice", { brand: m.choice.toUpperCase() })
          : t("referralOffer.noChoice")}
        {m.pro_granted_at
          ? ` · ${t("referralOffer.proOn", { date: formatDate(m.pro_granted_at) })}`
          : ""}
        {m.reject_reason ? ` · ${m.reject_reason}` : ""}
      </p>
      {!m.voucher_sent_at && (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={busy || m.count < target}
            onClick={() =>
              void run(
                () => adminReviewReferralOffer(m.user_id, true),
                t("referralOffer.verifiedToast"),
              )
            }
          >
            {t("referralOffer.verify")}
          </Button>
          <Input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={t("referralOffer.reason")}
            className="h-8 max-w-[14rem]"
            maxLength={300}
          />
          <Button
            size="sm"
            variant="outline"
            disabled={busy || reason.trim().length < 3}
            onClick={() =>
              void run(
                () => adminReviewReferralOffer(m.user_id, false, reason),
                t("referralOffer.rejectedToast"),
              )
            }
          >
            {t("referralOffer.reject")}
          </Button>
        </div>
      )}
      {m.verified_at && m.choice && !m.voucher_sent_at && (
        <div className="mt-3 flex flex-wrap gap-2">
          <Input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder={t("referralOffer.codePlaceholder")}
            className="h-8 max-w-xs font-mono"
            maxLength={120}
            autoComplete="off"
          />
          <Button size="sm" disabled={busy || code.trim().length < 4} onClick={() => void send()}>
            {t("referralOffer.send")}
          </Button>
        </div>
      )}
      {m.voucher_sent_at && (
        <p className="mt-2 text-xs text-muted-foreground">
          {t("referralOffer.sentAt", { date: formatDateTime(m.voucher_sent_at) })}
        </p>
      )}
    </div>
  );
}
