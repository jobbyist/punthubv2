import { createFileRoute, Link } from "@tanstack/react-router";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { AccountPage, RequireMember } from "@/components/account-gate";
import { AmbassadorLibrary } from "@/components/ambassador/library";
import { RgNotice } from "@/components/rg-notice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { PARTNERS_EMAIL, PARTNERS_WHATSAPP } from "@/lib/ambassadors/library";
import { money } from "@/lib/format";
import { headT } from "@/lib/i18n/head";

export const Route = createFileRoute("/partners/dashboard")({
  validateSearch: (s: Record<string, unknown>): { preview?: string } =>
    typeof s["preview"] === "string" ? { preview: s["preview"] } : {},
  head: ({ match }) => {
    const t = headT(match.context.locale, "ambassador");
    return {
      meta: [
        { title: t("meta.title") },
        { name: "description", content: t("meta.description") },
        { name: "robots", content: "noindex,nofollow" },
      ],
    };
  },
  component: () => <RequireMember>{() => <AmbassadorDashboard />}</RequireMember>,
});

type Dashboard = {
  profile: {
    name: string;
    status: string;
    trialStart: string | null;
    trialEnd: string | null;
    referralCode: string | null;
    discountCode: string | null;
    discountUsed: number;
    discountMax: number;
    discountActive: boolean;
    demo: boolean;
    payoutMinimum: number | null;
    proRate: number;
    paygRate: number;
  };
  totals: Record<
    | "clicks"
    | "uniqueClicks"
    | "registrations"
    | "qualified"
    | "proPayments"
    | "proMembers"
    | "paygPayments"
    | "pending"
    | "approved"
    | "paid"
    | "reversed",
    number
  >;
  referrals: { id: string; registeredAt: string; qualified: boolean; pro: boolean }[];
  commissions: {
    createdAt: string;
    type: string;
    revenue: number;
    rate: number;
    amount: number;
    status: string;
    referral: string | null;
  }[];
  payoutSchedule?: string | null;
  /** Null until Puntr starts the Festive League campaign for this ambassador. */
  festive?: {
    from: string;
    to: string;
    inviteCode: string | null;
    privateInviteCode: string | null;
    joined: boolean;
    joins: number;
    active: number;
    privateMembers: number;
    targets: Record<"joins" | "active" | "privateMembers" | "posts", number | null>;
  } | null;
  payouts?: { amount: number; reference: string; createdAt: string }[];
  progress: {
    goals: Record<string, number>;
    contributions: number;
    replies: number;
    activeDays: number;
    posts: number;
    qualifiedMonth: number;
    proMonth: number;
  };
};

const day = (iso: string) =>
  new Date(iso).toLocaleDateString("en-CA", { timeZone: "Africa/Johannesburg" });

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24">
      <h2 className="text-xl font-bold">{title}</h2>
      <div className="mt-2 space-y-3">{children}</div>
    </section>
  );
}

function Cards({ items }: { items: [string, string][] }) {
  return (
    <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {items.map(([k, v]) => (
        <div key={k} className="border border-border p-3">
          <dt className="text-xs text-muted-foreground">{k}</dt>
          <dd className="text-2xl font-bold tabular-nums">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

const SECTIONS = [
  "festive",
  "overview",
  "referrals",
  "earnings",
  "performance",
  "toolkit",
  "documentation",
  "support",
] as const;

/** The database returns only the signed-in ambassador's own figures; nothing here chooses whose. */
function AmbassadorDashboard() {
  const { t } = useTranslation("ambassador");
  const [from, setFrom] = useState("2026-12-01");
  const [to, setTo] = useState(() => day(new Date().toISOString()));
  const [data, setData] = useState<Dashboard | null>();
  const [failed, setFailed] = useState(false);
  const [campaign, setCampaign] = useState("");
  const [copied, setCopied] = useState("");
  const { preview } = Route.useSearch();

  useEffect(() => {
    let live = true;
    setFailed(false);
    const range = { p_from: from, p_to: to };
    // The preview function refuses anyone who is not an administrator.
    const db = supabase as unknown as SupabaseClient;
    void (
      preview
        ? db.rpc("admin_ambassador_preview", {
            p_ambassador: preview === "demo" ? null : preview,
            ...range,
          })
        : db.rpc("my_ambassador_dashboard", range)
    ).then(({ data: value, error }) => {
      if (!live) return;
      if (error) setFailed(true);
      else setData(value as Dashboard | null);
    });
    return () => {
      live = false;
    };
  }, [from, to, preview]);

  if (failed || !data) {
    return (
      <AccountPage>
        <h1 className="text-3xl font-bold">{t("title")}</h1>
        <p role="status" className="mt-4 border border-border p-4 text-sm">
          {failed
            ? t(preview ? "preview.denied" : "error")
            : data === null
              ? t("notAmbassador")
              : t("loading")}
        </p>
        <RgNotice className="mt-6" />
      </AccountPage>
    );
  }

  const { profile, totals, progress } = data;
  const minimum = profile.payoutMinimum;
  const code = profile.referralCode;
  const slug = campaign
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const link = code
    ? `https://puntr.co.za/?ref=${encodeURIComponent(code)}${slug ? `&utm_campaign=${slug}` : ""}`
    : "";
  const festive = data.festive;
  const festiveLink =
    festive?.inviteCode && code
      ? `https://puntr.co.za/l/${festive.inviteCode}?ref=${encodeURIComponent(code)}`
      : "";
  const privateLink = festive?.privateInviteCode
    ? `https://puntr.co.za/l/${festive.privateInviteCode}`
    : "";
  const festiveText = t("festive.shareText", {
    link: festiveLink,
    interpolation: { escapeValue: false },
  });
  const shareText = `${t("link.shareText")} ${link}`;
  const copy = (value: string) =>
    void navigator.clipboard?.writeText(value).then(() => setCopied(value));
  const conversion = totals.registrations
    ? `${Math.min(100, Math.round((totals.proMembers / totals.registrations) * 100))}%`
    : "–";
  const n = (v: number) => String(v);
  const goal = (
    label: string,
    actual: number,
    key: string,
    target: number | null | undefined = progress.goals[key],
  ) => {
    return (
      <li key={key} className="flex flex-wrap justify-between gap-2 py-2">
        <span>{label}</span>
        <span className="tabular-nums">
          {target
            ? t("performance.progress", {
                actual,
                target,
                percent: Math.min(100, Math.round((actual / target) * 100)),
              })
            : actual}
        </span>
      </li>
    );
  };

  return (
    <AccountPage>
      <h1 className="text-3xl font-bold">{t("title")}</h1>
      <p className="text-sm font-semibold text-primary">{t("tagline")}</p>
      {preview && (
        <p role="status" className="mt-3 border border-primary p-3 text-sm">
          <strong>{t("preview.banner", { name: profile.name })}</strong>
          {profile.demo && <span className="block">{t("preview.demo")}</span>}
        </p>
      )}
      <nav aria-label={t("nav.label")} className="mt-4 flex gap-4 overflow-x-auto text-sm">
        {SECTIONS.filter((s) => s !== "festive" || festive).map((s) => (
          <a key={s} href={`#${s}`} className="whitespace-nowrap py-2 font-semibold">
            {t(`nav.${s}`)}
          </a>
        ))}
      </nav>
      <div className="mt-2 flex flex-wrap gap-2">
        <label className="text-xs">
          {t("from")}
          <Input
            type="date"
            value={from}
            max={to}
            onChange={(e) => e.target.value && setFrom(e.target.value)}
          />
        </label>
        <label className="text-xs">
          {t("to")}
          <Input
            type="date"
            value={to}
            min={from}
            onChange={(e) => e.target.value && setTo(e.target.value)}
          />
        </label>
      </div>
      <div className="mt-6 space-y-8">
        {festive && (
          <Section id="festive" title={t("nav.festive")}>
            <div className="space-y-3 rounded-2xl border border-primary bg-primary/5 p-4">
              <p className="text-sm">{t("festive.body")}</p>
              {festive.joined ? (
                <p className="text-sm font-semibold text-primary">{t("festive.coCaptain")}</p>
              ) : (
                festive.inviteCode && (
                  <Button asChild>
                    <Link to="/l/$code" params={{ code: festive.inviteCode }}>
                      {t("festive.join")}
                    </Link>
                  </Button>
                )
              )}
              {festiveLink && (
                <>
                  <h3 className="font-bold">{t("festive.link")}</h3>
                  <p className="break-all text-sm">{festiveLink}</p>
                  <div className="flex flex-wrap gap-2">
                    <Button onClick={() => copy(festiveLink)}>
                      {copied === festiveLink ? t("link.copied") : t("link.copy")}
                    </Button>
                    <Button asChild variant="outline">
                      <a
                        href={`https://wa.me/?text=${encodeURIComponent(festiveText)}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {t("link.whatsapp")}
                      </a>
                    </Button>
                  </div>
                </>
              )}
            </div>
            <h3 className="font-bold">
              {t("festive.targets", { from: festive.from, to: festive.to })}
            </h3>
            <ul className="divide-y divide-border text-sm">
              {(["joins", "active", "privateMembers"] as const).map((k) =>
                goal(t(`festive.${k}`), festive[k], k, festive.targets[k]),
              )}
            </ul>
            <p className="text-xs text-muted-foreground">{t("festive.note")}</p>
            <h3 className="font-bold">{t("festive.privateTitle")}</h3>
            <p className="text-sm">{t("festive.privateBody")}</p>
            <Button asChild variant="outline">
              <Link to="/leagues">{t("festive.privateCta")}</Link>
            </Button>
          </Section>
        )}
        <Section id="overview" title={t("nav.overview")}>
          <Cards
            items={[
              [t("metric.clicks"), n(totals.clicks)],
              [t("metric.uniqueClicks"), n(totals.uniqueClicks)],
              [t("metric.registrations"), n(totals.registrations)],
              [t("metric.qualified"), n(totals.qualified)],
              [t("metric.proMembers"), n(totals.proMembers)],
              [t("metric.proPayments"), n(totals.proPayments)],
              [t("metric.paygPayments"), n(totals.paygPayments)],
              [t("metric.conversion"), conversion],
              [t("metric.pending"), money(Number(totals.pending))],
              [t("metric.approved"), money(Number(totals.approved))],
              [t("metric.earned"), money(Number(totals.approved) + Number(totals.paid))],
              [t("metric.paid"), money(Number(totals.paid))],
              [t("metric.reversed"), money(Number(totals.reversed))],
            ]}
          />
          <p className="text-xs text-muted-foreground">{t("clicksNote")}</p>
          <h3 className="font-bold">{t("profile.title")}</h3>
          <p className="text-sm">{profile.name}</p>
          <dl className="text-sm">
            {(
              [
                [t("profile.status"), t(`profile.statusValue.${profile.status}`)],
                [
                  t("profile.trial"),
                  profile.trialStart && profile.trialEnd
                    ? `${profile.trialStart} – ${profile.trialEnd}`
                    : t("profile.notSet"),
                ],
                [
                  t("profile.discount"),
                  !profile.discountCode
                    ? t("profile.discountNone")
                    : profile.discountActive
                      ? t("profile.discountUse", {
                          code: profile.discountCode,
                          used: profile.discountUsed,
                          max: profile.discountMax,
                        })
                      : t("profile.discountOff", { code: profile.discountCode }),
                ],
              ] as const
            ).map(([k, v]) => (
              <div
                key={k}
                className="flex flex-wrap justify-between gap-2 border-t border-border py-2"
              >
                <dt className="text-muted-foreground">{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          {profile.discountCode && (
            <p className="text-xs text-muted-foreground">{t("discountNote")}</p>
          )}
        </Section>
        <Section id="referrals" title={t("nav.referrals")}>
          {code && (
            <div className="space-y-2 border border-border p-4">
              <h3 className="font-bold">{t("link.title")}</h3>
              <p className="break-all text-sm">{link}</p>
              <p className="text-sm">
                {t("link.code")}: <strong>{code}</strong>
              </p>
              <label className="block text-xs">
                {t("link.campaign")}
                <Input
                  value={campaign}
                  maxLength={40}
                  onChange={(e) => setCampaign(e.target.value)}
                />
              </label>
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => copy(link)}>
                  {copied === link ? t("link.copied") : t("link.copy")}
                </Button>
                <Button variant="outline" onClick={() => copy(code)}>
                  {copied === code ? t("link.copied") : t("link.copyCode")}
                </Button>
                <Button asChild variant="outline">
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {t("link.whatsapp")}
                  </a>
                </Button>
                <Button
                  variant="outline"
                  onClick={() =>
                    navigator.share
                      ? void navigator.share({ text: shareText }).catch(() => {})
                      : copy(shareText)
                  }
                >
                  {t("link.share")}
                </Button>
              </div>
            </div>
          )}
          <p className="text-xs text-muted-foreground">{t("referrals.note")}</p>
          {data.referrals.length ? (
            <table className="w-full text-left text-sm">
              <thead>
                <tr>
                  <th>{t("referrals.ref")}</th>
                  <th>{t("referrals.date")}</th>
                  <th>{t("referrals.status")}</th>
                </tr>
              </thead>
              <tbody>
                {data.referrals.map((r) => (
                  <tr key={r.id} className="border-t border-border tabular-nums">
                    <td className="py-2">{r.id}</td>
                    <td>{day(r.registeredAt)}</td>
                    <td>
                      {t(
                        `referrals.${r.pro ? "converted" : r.qualified ? "qualified" : "registered"}`,
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="text-sm">{t("none")}</p>
          )}
        </Section>
        <Section id="earnings" title={t("nav.earnings")}>
          <p className="text-sm">
            {t("earnings.explain", {
              pro: Number(profile.proRate),
              payg: Number(profile.paygRate),
            })}
          </p>
          <p className="text-xs text-muted-foreground">
            {data.payoutSchedule
              ? `${minimum ? `${t("earnings.minimumOnly", { amount: money(minimum) })} ` : ""}${t("earnings.schedule", { schedule: data.payoutSchedule })}`
              : minimum
                ? t("earnings.payoutMinimum", { amount: money(minimum) })
                : t("earnings.payout")}
          </p>
          <ul className="divide-y divide-border text-sm">
            {data.commissions.map((c, i) => (
              <li key={i} className="flex flex-wrap justify-between gap-2 py-2">
                <span>
                  {day(c.createdAt)} ·{" "}
                  {t(
                    `earnings.type.${["pro_recurring", "payg_credit", "ambassador_referral"].includes(c.type) ? c.type : "other"}`,
                  )}
                  {c.referral ? ` · ${c.referral}` : ""}
                  <span className="block text-xs text-muted-foreground">
                    {Number(c.rate) > 0 &&
                      t("earnings.line", {
                        rate: Number(c.rate),
                        revenue: money(Number(c.revenue)),
                      })}
                  </span>
                </span>
                <span className="text-right tabular-nums">
                  <strong>{money(Number(c.amount))}</strong>
                  <span className="block text-xs">{t(`earnings.status.${c.status}`)}</span>
                </span>
              </li>
            ))}
            {!data.commissions.length && <li className="py-2">{t("none")}</li>}
          </ul>
          <h3 className="font-bold">{t("earnings.payouts")}</h3>
          <ul className="divide-y divide-border text-sm">
            {(data.payouts ?? []).map((p) => (
              <li key={p.reference} className="flex flex-wrap justify-between gap-2 py-2">
                <span>
                  {day(p.createdAt)} · {p.reference}
                </span>
                <strong className="tabular-nums">{money(Number(p.amount))}</strong>
              </li>
            ))}
            {!data.payouts?.length && <li className="py-2">{t("earnings.noPayouts")}</li>}
          </ul>
        </Section>
        <Section id="performance" title={t("nav.performance")}>
          <p className="text-xs text-muted-foreground">{t("performance.note")}</p>
          <h3 className="font-bold">{t("performance.weekly")}</h3>
          <ul className="divide-y divide-border text-sm">
            {goal(
              t("performance.contributions"),
              progress.contributions,
              "community_contributions_per_week",
            )}
            {goal(t("performance.replies"), progress.replies, "helpful_replies_per_week")}
            {goal(t("performance.days"), progress.activeDays, "community_days_per_week")}
          </ul>
          <h3 className="font-bold">{t("performance.monthly")}</h3>
          <ul className="divide-y divide-border text-sm">
            {goal(t("performance.posts"), progress.posts, "posts_per_month")}
            {goal(t("performance.qualified"), progress.qualifiedMonth, "qualified_registrations")}
            {goal(t("performance.pro"), progress.proMonth, "pro_conversions")}
          </ul>
        </Section>
        <Section id="toolkit" title={t("nav.toolkit")}>
          <p className="text-xs text-muted-foreground">{t("library.note")}</p>
          <AmbassadorLibrary
            section="toolkit"
            preview={preview}
            code={code}
            discount={profile.discountCode}
            link={link}
            festiveLink={festiveLink}
            privateLink={privateLink}
          />
        </Section>
        <Section id="documentation" title={t("nav.documentation")}>
          <AmbassadorLibrary
            section="documentation"
            preview={preview}
            code={code}
            discount={profile.discountCode}
            link={link}
            festiveLink={festiveLink}
            privateLink={privateLink}
          />
        </Section>
        <Section id="support" title={t("nav.support")}>
          <p className="text-sm">{t("support.body")}</p>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <a href={`mailto:${PARTNERS_EMAIL}`}>{t("support.email")}</a>
            </Button>
            <Button asChild variant="outline">
              <a
                href={`https://wa.me/${PARTNERS_WHATSAPP.replace(/\D/g, "")}`}
                target="_blank"
                rel="noreferrer"
              >
                {t("support.whatsapp")}
              </a>
            </Button>
          </div>
        </Section>
        <RgNotice />
      </div>
    </AccountPage>
  );
}
