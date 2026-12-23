import { createFileRoute, Link } from "@tanstack/react-router";
import { PuntPointsLogo } from "@/components/rewards/puntpoints-logo";
import {
  Coins,
  Crown,
  HandHeart,
  Lock,
  Shirt,
  Ticket,
  ShoppingBag,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { Spotlight, SparkBurst, Stagger, StaggerItem, TickNumber } from "@/components/motion/kit";
import { RgNotice } from "@/components/rg-notice";
import { ReferralCard } from "@/components/referral-card";
import { useSession } from "@/components/session";
import { historyLabelKey } from "@/lib/points-history";
import { Button } from "@/components/ui/button";
import { useAsync } from "@/hooks/use-async";
import { supabase } from "@/integrations/supabase/client";
import { formatDate, money, points } from "@/lib/format";
import { headT } from "@/lib/i18n/head";
import { rewardImage } from "@/lib/reward-images";
import { analytics } from "@/lib/analytics";
import {
  affordability,
  groupByCategory,
  needsGamblingLabels,
  redeemErrorKey,
  ruleLimit,
  type RewardCategory,
} from "@/lib/rewards";
import {
  fetchBalance,
  fetchCatalogue,
  fetchHistory,
  fetchRedemptions,
  fetchRewards,
  fetchRewardsStatus,
  fetchRules,
  notifyPointsChanged,
} from "@/lib/rewards-data";

export const Route = createFileRoute("/rewards")({
  head: ({ match }) => {
    const t = headT(match.context.locale, "rewards");
    return {
      links: [{ rel: "canonical", href: "https://puntr.co.za/rewards" }],
      meta: [
        { title: t("meta.title") },
        { name: "description", content: t("meta.description") },
        { property: "og:title", content: t("meta.title") },
        { property: "og:description", content: t("meta.description") },
      ],
    };
  },
  component: Rewards,
});

function Earn() {
  const { t } = useTranslation("rewards");
  const { data } = useAsync(fetchRules, []);
  if (!data || data.length === 0) return null;
  return (
    <section className="card-surface p-5">
      <h2 className="text-lg">{t("earn.title")}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{t("earn.body")}</p>
      <ul className="mt-3 divide-y divide-border text-sm">
        {data.map((r) => {
          const limit = ruleLimit(r);
          return (
            <li key={r.code} className="flex flex-wrap items-baseline justify-between gap-2 py-2">
              <span>
                {t(`rule.${r.code}`, { defaultValue: r.title })}
                {limit && (
                  <span className="ml-2 text-xs text-muted-foreground">
                    {t(`earn.limit.${limit.kind}`, { count: limit.count })}
                  </span>
                )}
              </span>
              <span className="font-semibold text-primary tnum">
                {r.code === "pick_upset_bonus"
                  ? t("earn.upsetBonus")
                  : `+${r.code === "pick_settled" ? t("earn.settledRange") : points(r.points)}`}{" "}
                {r.code === "pick_upset_bonus" ? null : t("unit")}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const CATEGORY_ICON: Record<RewardCategory, LucideIcon> = {
  ott_voucher: Ticket,
  retail_voucher: ShoppingBag,
  credit_pack: Coins,
  pro_pass: Crown,
  puntr_merch: Shirt,
  sports_merch: Trophy,
  match_tickets: Ticket,
};

function Catalogue({
  balance,
  signedIn,
  onChange,
}: {
  balance: number;
  signedIn: boolean;
  onChange: () => void;
}) {
  const { t } = useTranslation("rewards");
  const [tick, setTick] = useState(0);
  const { data, failed } = useAsync(fetchCatalogue, [tick, balance]);
  const { data: betting } = useAsync(
    () => (signedIn ? fetchRewards() : Promise.resolve([])),
    [tick, signedIn],
  );
  const [confirm, setConfirm] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function redeem(id: string) {
    setBusy(true);
    const { error } = await supabase.rpc("redeem_reward", { p_reward: id });
    setBusy(false);
    setConfirm(null);
    if (error) {
      const key = redeemErrorKey(error);
      if (key === "identity_not_verified")
        toast.error(t("redeem.error.identity_not_verified"), {
          action: {
            label: t("redeem.verifyCta"),
            onClick: () => window.location.assign("/account#identity"),
          },
        });
      else toast.error(t(`redeem.error.${key}`));
    } else {
      analytics.rewardRedeemed("catalogue");
      toast.success(t("redeem.done"));
    }
    notifyPointsChanged();
    setTick((n) => n + 1);
    onChange();
  }

  if (failed || !data) return null;
  const groups = groupByCategory(data);
  const bettingVouchers = (betting ?? []).filter((r) => needsGamblingLabels(r.kind));
  const opensAt = data.find((r) => !r.available)?.available_from;

  const action = (r: {
    id: string;
    points_cost: number;
    in_stock: boolean;
    available: boolean;
    available_from?: string;
  }) => {
    const afford = affordability(balance, r.points_cost);
    if (!r.available)
      return (
        <Button className="mt-auto w-full" variant="outline" disabled>
          <Lock className="mr-1.5 size-3.5" aria-hidden="true" />
          {t("catalogue.opens", { date: formatDate(r.available_from ?? opensAt ?? Date.now()) })}
        </Button>
      );
    if (!signedIn)
      return (
        <Button asChild className="mt-auto w-full">
          <Link to="/join">{t("signIn.cta")}</Link>
        </Button>
      );
    if (confirm === r.id)
      return (
        <div className="mt-auto flex flex-wrap gap-2">
          <Button disabled={busy} onClick={() => void redeem(r.id)}>
            {busy ? t("redeem.working") : t("redeem.confirm", { cost: points(r.points_cost) })}
          </Button>
          <Button variant="outline" disabled={busy} onClick={() => setConfirm(null)}>
            {t("redeem.cancel")}
          </Button>
        </div>
      );
    return (
      <Button
        className="mt-auto w-full"
        disabled={!r.in_stock || !afford.ok}
        onClick={() => setConfirm(r.id)}
      >
        {!r.in_stock
          ? t("redeem.outOfStock")
          : afford.ok
            ? t("redeem.button")
            : t("redeem.short", { short: points(afford.short) })}
      </Button>
    );
  };

  return (
    <section className="mt-8" aria-labelledby="catalogue-title">
      <h2 id="catalogue-title" className="text-xl">
        {t("catalogue.title")}
      </h2>
      {opensAt && (
        <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
          <Lock className="size-3.5" aria-hidden="true" />
          {t("catalogue.preview", { date: formatDate(opensAt) })}
        </p>
      )}
      {groups.length === 0 && bettingVouchers.length === 0 && (
        <p className="card-surface mt-3 p-5 text-sm text-muted-foreground">
          {t("catalogue.empty")}
        </p>
      )}
      {groups.map((g) => {
        const Icon = CATEGORY_ICON[g.category];
        return (
          <div key={g.category} className="mt-5">
            <h3 className="flex items-center gap-2 text-base">
              <span className="rounded-xl grid size-7 place-items-center bg-primary-soft text-primary">
                <Icon className="size-4" aria-hidden="true" />
              </span>
              {t(`category.${g.category}`, {
                defaultValue: g.category === "retail_voucher" ? "Retail vouchers" : g.category,
              })}
            </h3>
            <Stagger as="ul" className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {g.items.map((r) => (
                <StaggerItem
                  as="li"
                  key={r.id}
                  className={`card-surface card-interactive flex flex-col gap-2 p-4 ${r.available ? "" : "opacity-90"}`}
                >
                  {rewardImage(r.code) && (
                    <img
                      src={rewardImage(r.code) ?? undefined}
                      alt={r.title}
                      width={1200}
                      height={1200}
                      loading="lazy"
                      decoding="async"
                      className="-mx-4 -mt-4 mb-1 aspect-[4/3] w-[calc(100%+2rem)] max-w-none object-cover"
                    />
                  )}
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-bold leading-snug">{r.title}</p>
                    {r.face_value_cents !== null && (
                      <span className="rounded-full shrink-0 bg-foreground px-2 py-0.5 text-xs font-bold text-background tnum">
                        {money(r.face_value_cents / 100)}
                      </span>
                    )}
                  </div>
                  {r.description && (
                    <p className="text-xs text-muted-foreground">{r.description}</p>
                  )}
                  {r.funded_by !== "puntr" && r.sponsor && (
                    <p className="text-xs text-muted-foreground">
                      {r.sponsor_url ? (
                        <a
                          href={r.sponsor_url}
                          target="_blank"
                          rel="noreferrer noopener sponsored"
                          className="underline"
                        >
                          {t(
                            r.funded_by === "partner" ? "catalogue.partner" : "catalogue.sponsor",
                            {
                              name: r.sponsor,
                            },
                          )}
                        </a>
                      ) : (
                        t(r.funded_by === "partner" ? "catalogue.partner" : "catalogue.sponsor", {
                          name: r.sponsor,
                        })
                      )}
                    </p>
                  )}
                  {r.funded_by === "puntr" && (
                    <p className="text-xs text-muted-foreground">{t("catalogue.byPuntr")}</p>
                  )}
                  <p className="text-lg font-extrabold tnum">
                    {points(r.points_cost)}{" "}
                    <span className="text-xs font-normal text-muted-foreground">{t("unit")}</span>
                  </p>
                  {r.terms && <p className="text-[11px] text-muted-foreground">{r.terms}</p>}
                  {action(r)}
                </StaggerItem>
              ))}
            </Stagger>
          </div>
        );
      })}
      {bettingVouchers.length > 0 && (
        <div className="mt-5">
          <h3 className="text-base">
            {t("kind.betting_voucher")}{" "}
            <span className="ml-1 border border-border px-1.5 text-xs text-muted-foreground">
              {t("ad")}
            </span>
          </h3>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {bettingVouchers.map((r) => (
              <li key={r.id} className="card-surface flex flex-col gap-2 p-4">
                <p className="text-sm font-bold">{r.title}</p>
                {r.sponsor && (
                  <p className="text-xs text-muted-foreground">
                    {t("catalogue.sponsor", { name: r.sponsor })}
                  </p>
                )}
                <p className="text-lg font-extrabold tnum">
                  {points(r.points_cost)}{" "}
                  <span className="text-xs font-normal text-muted-foreground">{t("unit")}</span>
                </p>
                <RgNotice variant="compact" />
                {action({ ...r, available: true })}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function Redemptions({ tick, userId }: { tick: number; userId: string }) {
  const { t } = useTranslation("rewards");
  const { data } = useAsync(() => fetchRedemptions(userId), [tick, userId]);
  if (!data || data.length === 0) return null;
  return (
    <section className="card-surface p-5">
      <h2 className="text-lg">{t("redemptions.title")}</h2>
      <ul className="mt-3 divide-y divide-border text-sm">
        {data.map((r) => (
          <li key={r.id} className="py-3">
            <p className="font-semibold">{r.reward?.title ?? t("redemptions.unknown")}</p>
            <p className="text-xs text-muted-foreground tnum">
              {formatDate(r.created_at)} · {points(r.points)} {t("unit")} ·{" "}
              {t(`redemptions.status.${r.status}`)}
            </p>
            {r.status === "fulfilled" && r.voucher_code && (
              <p className="mt-2 flex flex-wrap items-center gap-2">
                <code className="rounded-full break-all border border-border bg-muted/40 px-2 py-1 text-xs">
                  {r.voucher_code}
                </code>
                <button
                  type="button"
                  className="text-xs underline"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(r.voucher_code ?? "");
                      toast.success(t("redemptions.copied"));
                    } catch {
                      toast.error(t("redemptions.copyFailed"));
                    }
                  }}
                >
                  {t("redemptions.copy")}
                </button>
              </p>
            )}
            {r.status === "cancelled" && r.note && (
              <p className="mt-1 text-xs text-muted-foreground">{r.note}</p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

const HISTORY_PAGE = 15;

function History({ tick, userId }: { tick: number; userId: string }) {
  const { t } = useTranslation("rewards");
  const [limit, setLimit] = useState(HISTORY_PAGE);
  const { data, failed } = useAsync(() => fetchHistory(userId, limit), [tick, userId, limit]);
  // Keep the rows on screen while the next page loads.
  const [shown, setShown] = useState<Awaited<ReturnType<typeof fetchHistory>> | null>(null);
  useEffect(() => {
    if (data) setShown(data);
  }, [data]);
  if (!shown && !failed) return null;
  const rows = shown?.rows ?? [];
  const total = shown?.total ?? 0;
  return (
    <section className="card-surface p-5" id="points-history">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg">{t("history.title")}</h2>
        {rows.length > 0 && (
          <span className="text-xs text-muted-foreground tnum">
            {t("history.count", { shown: rows.length, total })}
          </span>
        )}
      </div>
      {!shown ? (
        <p className="mt-3 text-sm text-muted-foreground">{t("history.error")}</p>
      ) : rows.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">{t("history.empty")}</p>
      ) : (
        <ul className="mt-3 divide-y divide-border text-sm">
          {rows.map((h) => (
            <li key={h.id} className="flex items-center justify-between gap-3 py-2.5">
              <span className="min-w-0">
                <span className="block font-medium">{t(historyLabelKey(h))}</span>
                <span className="block text-xs text-muted-foreground">
                  {h.rule_code === "quest" && h.reason ? `${h.reason} · ` : ""}
                  <span className="tnum">{formatDate(h.created_at)}</span>
                </span>
              </span>
              <span
                className={`shrink-0 font-semibold tnum ${h.points < 0 ? "text-muted-foreground" : "text-primary"}`}
              >
                {h.points > 0 ? "+" : ""}
                {points(h.points)}
              </span>
            </li>
          ))}
        </ul>
      )}
      {rows.length < total && (
        <Button
          variant="outline"
          size="sm"
          className="mt-3 w-full"
          onClick={() => setLimit((n) => n + HISTORY_PAGE)}
        >
          {t("history.more")}
        </Button>
      )}
    </section>
  );
}

/** The member's PuntPoints: the number glides to its new value and a small burst marks a gain. */
function BalanceCard({ value }: { value: number }) {
  const { t } = useTranslation("rewards");
  const [burst, setBurst] = useState(0);
  const last = useRef(value);
  useEffect(() => {
    if (value > last.current && last.current > 0) setBurst((n) => n + 1);
    last.current = value;
  }, [value]);
  return (
    <Spotlight className="card-surface p-5">
      <div aria-live="polite" className="relative">
        <p className="flex items-center gap-2 text-xs font-bold text-muted-foreground">
          <span className="grid size-6 place-items-center rounded-md bg-primary-soft text-primary">
            <Coins className="size-3.5" aria-hidden="true" />
          </span>
          {t("balance")}
        </p>
        <p className="relative mt-2 inline-block text-4xl font-extrabold">
          <TickNumber value={value} format={(n) => points(Math.round(n))} />{" "}
          <span className="text-base font-semibold text-muted-foreground">{t("unit")}</span>
          <SparkBurst fire={burst} />
        </p>
      </div>
    </Spotlight>
  );
}

const USES = [
  { key: "vouchers", icon: Ticket },
  { key: "retail", icon: ShoppingBag },
  { key: "credits", icon: Coins },
  { key: "pro", icon: Crown },
  { key: "tickets", icon: Trophy },
  { key: "support", icon: HandHeart },
] as const;

function Uses() {
  const { t } = useTranslation("rewards");
  return (
    <section className="mt-8" aria-labelledby="uses-title">
      <h2 id="uses-title" className="text-xl">
        {t("uses.title")}
      </h2>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {USES.map(({ key, icon: Icon }) => (
          <li key={key} className="card-surface flex gap-3 p-4 lg:flex-col">
            <Icon className="size-5 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <h3 className="text-sm font-bold">{t(`uses.${key}.title`)}</h3>
              <p className="mt-1 text-xs text-muted-foreground">{t(`uses.${key}.body`)}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Rewards() {
  const { t } = useTranslation("rewards");
  const { loading, user, profile, emailConfirmed } = useSession();
  const [tick, setTick] = useState(0);
  const status = useAsync(fetchRewardsStatus, [tick]);
  const bal = useAsync(() => (profile ? fetchBalance() : Promise.resolve(0)), [profile?.id, tick]);
  const on = status.data?.points ?? false;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <header className="grid items-end gap-6 lg:grid-cols-[1fr_320px]">
        <div>
          <PuntPointsLogo className="mb-3 text-2xl" />
          <h1 className="text-3xl sm:text-[40px] sm:leading-[1.1]">{t("title")}</h1>
          <p className="mt-3 max-w-xl text-sm text-muted-foreground">{t("value.body")}</p>
          {!loading && !user && (
            <Button asChild className="mt-4">
              <Link to="/join">{t("signIn.cta")}</Link>
            </Button>
          )}
        </div>
        {on && profile && <BalanceCard value={bal.data ?? 0} />}
      </header>

      {status.data && !on && (
        <section className="card-surface mt-6 p-5">
          <h2 className="text-lg">{t("soon.title")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{t("soon.body")}</p>
        </section>
      )}

      {on && user && profile && !emailConfirmed && (
        <section className="card-surface mt-6 flex flex-wrap items-center justify-between gap-3 p-5">
          <div>
            <p className="text-sm font-semibold">{t("confirm.title")}</p>
            <p className="mt-1 text-xs text-muted-foreground">{t("confirm.body")}</p>
          </div>
          <Button asChild>
            <Link to="/account/security">{t("confirm.cta")}</Link>
          </Button>
        </section>
      )}

      <Uses />

      {status.data?.rewards ? (
        <Catalogue
          balance={bal.data ?? 0}
          signedIn={Boolean(profile)}
          onChange={() => setTick((n) => n + 1)}
        />
      ) : (
        status.data && (
          <section className="card-surface mt-8 p-5">
            <h2 className="text-lg">{t("catalogue.title")}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{t("catalogue.soon")}</p>
          </section>
        )
      )}

      {on && (
        <div className="mt-8 grid items-start gap-5 lg:grid-cols-2">
          <Earn />
          <div className="space-y-5">
            {profile && <ReferralCard />}
            {profile && <Redemptions tick={tick} userId={profile.id} />}
            {profile && <History tick={tick} userId={profile.id} />}
          </div>
        </div>
      )}

      <p className="mt-8 text-xs text-muted-foreground">{t("rules.note")}</p>
      <RgNotice variant="compact" className="mt-4" />
    </div>
  );
}
