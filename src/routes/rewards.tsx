import { createFileRoute, Link } from "@tanstack/react-router";
import { PuntPointsLogo } from "@/components/rewards/puntpoints-logo";
import {
  ChevronDown,
  Coins,
  Crown,
  HandHeart,
  Lock,
  Ticket,
  ShoppingBag,
  Trophy,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { FeatureHero, featureHeroPrimary } from "@/components/feature/feature-hero";
import { FilterChips } from "@/components/match/filter-chips";
import { SparkBurst, TickNumber } from "@/components/motion/kit";
import { RewardTicketCard } from "@/components/rewards/reward-ticket";
import { RgNotice } from "@/components/rg-notice";
import { ReferralCard } from "@/components/referral-card";
import { useSession } from "@/components/session";
import { historyLabelKey } from "@/lib/points-history";
import { Button } from "@/components/ui/button";
import { useAsync } from "@/hooks/use-async";
import { supabase } from "@/integrations/supabase/client";
import { formatDate, money, points } from "@/lib/format";
import { headT } from "@/lib/i18n/head";
import { nextReward, REWARD_TABS, ticketsFor, type RewardTab } from "@/lib/reward-brands";
import { analytics } from "@/lib/analytics";
import { affordability, needsGamblingLabels, redeemErrorKey, ruleLimit } from "@/lib/rewards";
import {
  fetchBalance,
  fetchCatalogue,
  fetchHistory,
  fetchRedemptions,
  fetchRewards,
  fetchRewardsStatus,
  fetchRules,
  notifyPointsChanged,
  type CatalogueReward,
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
    <details className="group rounded-2xl bg-card px-5">
      <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
        <h2 className="text-lg">{t("page.rules")}</h2>
        <ChevronDown className="size-5 transition-transform group-open:rotate-180" aria-hidden />
      </summary>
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
      <Link
        to="/puntpoints"
        className="inline-flex min-h-14 items-center text-sm font-semibold text-primary hover:underline"
      >
        {t("page.more")}
      </Link>
    </details>
  );
}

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
  const [tab, setTab] = useState<RewardTab>("vouchers");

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
  const tickets = ticketsFor(data, tab);
  const tabs = REWARD_TABS.filter((k) => ticketsFor(data, k).length > 0);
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
        <Button className="w-full" variant="outline" disabled>
          <Lock className="mr-1.5 size-3.5" aria-hidden="true" />
          {t("catalogue.opens", { date: formatDate(r.available_from ?? opensAt ?? Date.now()) })}
        </Button>
      );
    if (!signedIn)
      return (
        <Button asChild className="w-full">
          <Link to="/join">{t("signIn.cta")}</Link>
        </Button>
      );
    // Out of reach: the ticket already says how many points are left, so there is no dead button.
    if (r.in_stock && !afford.ok) return null;
    if (confirm === r.id)
      return (
        <div className="flex flex-wrap gap-2">
          <Button disabled={busy} onClick={() => void redeem(r.id)}>
            {busy ? t("redeem.working") : t("redeem.confirm", { cost: points(r.points_cost) })}
          </Button>
          <Button variant="outline" disabled={busy} onClick={() => setConfirm(null)}>
            {t("redeem.cancel")}
          </Button>
        </div>
      );
    return (
      <Button className="w-full" disabled={!r.in_stock} onClick={() => setConfirm(r.id)}>
        {t(r.in_stock ? "redeem.button" : "redeem.outOfStock")}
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
      {tabs.length === 0 && bettingVouchers.length === 0 && (
        <p className="card-surface mt-3 p-5 text-sm text-muted-foreground">
          {t("catalogue.empty")}
        </p>
      )}
      {tabs.length > 1 && (
        <FilterChips
          id="reward-tabs"
          className="mt-4"
          chips={tabs.map((k) => ({ key: k, label: t(`page.tabs.${k}`) }))}
          active={tab}
          onSelect={(k) => setTab(k as RewardTab)}
          label={t("page.tabs.label")}
        />
      )}
      <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {tickets.map((x) => (
          <RewardTicketCard
            key={x.key}
            ticket={x}
            balance={balance}
            signedIn={signedIn}
            action={action}
          />
        ))}
      </ul>
      <p className="mt-4 text-xs leading-relaxed text-muted-foreground">{t("trademarks")}</p>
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
    <section className="card-surface scroll-mt-24 p-5" id="points-history" tabIndex={-1}>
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

/** The member's points on green, with the way to the next reward. The number glides and a small burst marks a gain. */
function PointsHero({ value, rows }: { value: number; rows: CatalogueReward[] }) {
  const { t } = useTranslation("rewards");
  const [burst, setBurst] = useState(0);
  const last = useRef(value);
  useEffect(() => {
    if (value > last.current && last.current > 0) setBurst((n) => n + 1);
    last.current = value;
  }, [value]);
  const goal = nextReward(rows, value);
  return (
    <header className="relative isolate overflow-hidden rounded-[1.75rem] bg-[#00702f] p-6 text-white sm:p-8">
      <svg
        aria-hidden
        viewBox="0 0 390 300"
        preserveAspectRatio="xMaxYMin slice"
        className="absolute inset-0 -z-10 size-full"
        fill="#0b8a40"
      >
        <g className="puntr-bob">
          <circle cx="352" cy="58" r="74" />
          <circle cx="250" cy="8" r="34" />
          <circle cx="372" cy="196" r="28" />
        </g>
      </svg>
      <h1 className="text-base font-medium tracking-normal">{t("page.balance")}</h1>
      <div className="mt-3 flex items-end justify-between gap-4">
        <p
          aria-live="polite"
          className="relative font-display text-[64px] font-extrabold leading-[0.9] tracking-tight tnum sm:text-[88px]"
        >
          <TickNumber value={value} format={(n) => points(Math.round(n))} />
          <span className="sr-only"> {t("unit")}</span>
          <SparkBurst fire={burst} />
        </p>
        <a
          href="#points-history"
          className="inline-flex h-11 items-center rounded-full bg-white px-5 text-sm font-bold text-[#00511f] transition-colors hover:bg-[#dcfce7]"
        >
          {t("page.history")}
        </a>
      </div>
      {rows.length > 0 && (
        <>
          <p className="mt-5 max-w-lg text-base leading-snug">
            {goal.open > 0 && `${t("page.open", { count: goal.open })} `}
            {goal.next
              ? t(goal.open > 0 ? "page.next" : "page.first", {
                  short: points(goal.short),
                  title: goal.next.title,
                })
              : t("page.all")}
          </p>
          <div className="mt-3 h-3 overflow-hidden rounded-full bg-[#00511f]" aria-hidden>
            <div
              className="puntr-grow-x h-full origin-left rounded-full bg-[#4ade80]"
              style={{ width: `${Math.max(2, goal.share * 100)}%` }}
            />
          </div>
        </>
      )}
    </header>
  );
}

const FASTER = [
  { key: "call", to: "/discover", hash: "quick-picks" },
  { key: "friend", to: "/rewards", hash: "invite" },
  { key: "duel", to: "/duels", hash: undefined },
] as const;

/** Three ways to earn, each with its button. The full rule list sits behind "Every way to earn". */
function GetThereFaster() {
  const { t } = useTranslation("rewards");
  return (
    <section className="rounded-2xl bg-card px-5 pb-2 pt-5" aria-labelledby="faster-title">
      <h2 id="faster-title" className="text-xl">
        {t("page.faster")}
      </h2>
      <ul className="mt-2 divide-y divide-border">
        {FASTER.map((f) => (
          <li key={f.key} className="flex min-h-16 items-center justify-between gap-4 py-2">
            <span className="text-base">{t(`page.${f.key}`)}</span>
            <Link
              to={f.to}
              {...(f.hash ? { hash: f.hash } : {})}
              className="inline-flex h-11 shrink-0 items-center rounded-full bg-primary-soft px-4 text-sm font-bold text-accent-foreground hover:bg-primary hover:text-primary-foreground"
            >
              {t(`page.${f.key}Cta`)}
            </Link>
          </li>
        ))}
      </ul>
    </section>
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
  const catalogue = useAsync(
    () => (status.data?.rewards ? fetchCatalogue() : Promise.resolve([])),
    [status.data?.rewards, tick],
  );
  const on = status.data?.points ?? false;

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
      {profile ? (
        <PointsHero value={bal.data ?? 0} rows={catalogue.data ?? []} />
      ) : (
        <FeatureHero
          logo={<PuntPointsLogo onInk className="text-lg" />}
          title={t("page.guest")}
          lead={t("page.guestLead")}
          actions={
            !loading &&
            !user && (
              <Link to="/join" search={{ mode: "create" }} className={featureHeroPrimary}>
                {t("page.join")}
              </Link>
            )
          }
        />
      )}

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
          <div className="space-y-5">
            <GetThereFaster />
            <Earn />
          </div>
          <div className="space-y-5">
            {profile && <ReferralCard />}
            {profile && <Redemptions tick={tick} userId={profile.id} />}
            {profile && <History tick={tick} userId={profile.id} />}
          </div>
        </div>
      )}

      {!profile && !loading && <Uses />}

      <p className="mt-8 text-xs text-muted-foreground">{t("rules.note")}</p>
      <RgNotice variant="compact" className="mt-4" />
    </div>
  );
}
