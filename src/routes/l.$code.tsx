import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { EmptyState } from "@/components/empty-state";
import { ReferralOfferCard } from "@/components/growth/referral-offer-card";
import { AppShell } from "@/components/layout/app-shell";
import { RgNotice } from "@/components/rg-notice";
import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import { trackEvent } from "@/lib/analytics";
import {
  FESTIVE_MEMBERS_SHOWN_FROM,
  FESTIVE_STEPS,
  loadFestiveCampaign,
} from "@/lib/festive-campaign";
import { headT } from "@/lib/i18n/head";
import {
  fetchLeaguePreview,
  joinLeague,
  leagueErrorKey,
  showsMemberCount,
  trackLeagueLimitHit,
  LEAGUE_CODE,
  type LeaguePreview,
} from "@/lib/leagues-data";
import { forgetPendingLeague, pendingLeague, rememberPendingLeague } from "@/lib/pool-move";
import { forgetRef, rememberRef, storedRef } from "@/lib/ref-store";

export const Route = createFileRoute("/l/$code")({
  validateSearch: (search: Record<string, unknown>): { ref?: string } => {
    const ref = typeof search["ref"] === "string" ? search["ref"].trim().slice(0, 32) : "";
    return /^[A-Za-z0-9_-]{4,32}$/.test(ref) ? { ref } : {};
  },
  loader: async ({ params }) => {
    const code = params.code.toUpperCase();
    if (!LEAGUE_CODE.test(code)) throw notFound();
    const [preview, festive] = await Promise.all([
      fetchLeaguePreview(code).catch(() => null),
      loadFestiveCampaign().catch(() => null),
    ]);
    if (!preview) throw notFound();
    // The public Festive League is where paid ads land, so it explains Puntr instead of reading as a private invite.
    return { code, preview, isFestive: festive?.invite_code === code };
  },
  head: ({ match, loaderData }) => {
    const t = headT(match.context.locale, "leagues");
    const festive = loaderData?.isFestive;
    const title = festive
      ? t("invite.festive.metaTitle")
      : loaderData
        ? t("invite.metaTitle", { name: loaderData.preview.name })
        : t("meta.title");
    const description = festive ? t("invite.festive.metaDescription") : t("invite.metaDescription");
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        // The pool's own card as the WhatsApp link preview (see /api/og/league/$code).
        ...(loaderData
          ? [
              {
                property: "og:image",
                content: `https://puntr.co.za/api/og/league/${loaderData.code}`,
              },
              { property: "og:image:width", content: "1200" },
              { property: "og:image:height", content: "630" },
              { property: "og:image:alt", content: title },
              { name: "twitter:card", content: "summary_large_image" },
              {
                name: "twitter:image",
                content: `https://puntr.co.za/api/og/league/${loaderData.code}`,
              },
            ]
          : []),
        { name: "robots", content: "noindex" },
      ],
    };
  },
  notFoundComponent: InviteMissing,
  component: Invite,
});

function InviteMissing() {
  const { t } = useTranslation("leagues");
  return (
    <AppShell>
      <EmptyState
        art="podium"
        title={t("invite.missing")}
        body={t("invite.missingBody")}
        action={
          <Button asChild>
            <Link to="/leagues">{t("invite.browse")}</Link>
          </Button>
        }
      />
    </AppShell>
  );
}

function Invite() {
  const { t } = useTranslation("leagues");
  const { t: tp } = useTranslation("pools");
  const { code, preview, isFestive } = Route.useLoaderData() as {
    code: string;
    preview: LeaguePreview;
    isFestive: boolean;
  };
  const { user, profile } = useSession();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const { ref } = Route.useSearch();
  const autoTried = useRef(false);
  const moved = preview.moved === true;

  // A member's personal link carries their referral code: keep it through sign-up so the join credits them.
  useEffect(() => {
    if (ref) rememberRef(ref);
  }, [ref]);

  useEffect(() => {
    if (moved) {
      trackEvent("pool_invite_viewed", {
        source: preview.origin ?? "other",
        authenticated: Boolean(user),
      });
    }
    // Once per page view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moved]);

  async function join(method: "tap" | "auto") {
    setBusy(true);
    try {
      const id = await joinLeague(code, ref ?? storedRef());
      forgetRef();
      forgetPendingLeague();
      trackEvent("league_joined", { via: "invite_link" });
      if (moved) trackEvent("pool_invite_joined", { method, source: preview.origin ?? "other" });
      void navigate({ to: "/leagues/$leagueId", params: { leagueId: id } });
    } catch (err) {
      forgetPendingLeague();
      const key = leagueErrorKey(err instanceof Error ? err.message : "");
      trackLeagueLimitHit(key, "join");
      toast.error(t(`errors.${key}`));
    } finally {
      setBusy(false);
    }
  }

  // A member who tapped "Sign up to join" here and signed in comes back to this page: join without a second tap.
  useEffect(() => {
    if (autoTried.current || !user || !profile) return;
    if (pendingLeague() !== code) return;
    autoTried.current = true;
    void join("auto");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, profile, code]);

  return (
    <AppShell>
      <section className="relative isolate mx-auto max-w-xl overflow-hidden rounded-[2rem] [clip-path:inset(0_round_2rem)] transform-gpu bg-[#0c100d] p-6 text-center text-white sm:p-10">
        <div className="pointer-events-none absolute -right-16 -top-20 -z-10 size-64 rounded-full bg-[#16A34A]/20 blur-3xl" />
        <p className="text-xs font-bold text-[#4ADE80]">
          {isFestive
            ? t("invite.festive.kicker")
            : moved
              ? tp("invite.kicker")
              : t("invite.kicker")}
        </p>
        <h1 className="mt-3 font-display text-4xl font-black leading-[.95] tracking-[-.04em] text-white sm:text-5xl">
          {preview.name}
        </h1>
        {isFestive ? (
          <>
            <p className="mt-3 text-sm font-semibold text-white/80">{t("invite.festive.dates")}</p>
            {preview.members >= FESTIVE_MEMBERS_SHOWN_FROM && (
              <p className="mt-1 text-xs text-white/60">
                {t("invite.festive.members", { count: preview.members })}
              </p>
            )}
            <p className="mt-4 text-sm text-white/70">{t("invite.festive.promise")}</p>
            <ol className="mx-auto mt-5 max-w-sm space-y-2 text-left text-sm text-white/85">
              {FESTIVE_STEPS.map((key, i) => (
                <li key={key} className="flex items-center gap-3">
                  <span className="grid size-7 shrink-0 place-items-center bg-[#16A34A] text-xs font-black text-white">
                    {i + 1}
                  </span>
                  {t(`invite.festive.${key}`)}
                </li>
              ))}
            </ol>
          </>
        ) : (
          <>
            <p className="mt-3 text-sm text-white/70">
              {!showsMemberCount(preview.members)
                ? t("invite.subNew", { captain: preview.captain })
                : moved && preview.expected
                  ? tp("invite.sub", {
                      captain: preview.captain,
                      count: preview.members,
                      expected: preview.expected,
                    })
                  : t("invite.sub", { captain: preview.captain, count: preview.members })}
            </p>
            <p className="mt-4 text-sm text-white/70">
              {moved ? tp("invite.promise") : t("invite.promise")}
            </p>
          </>
        )}
        <div className="mt-6">
          {user ? (
            <Button onClick={() => void join("tap")} disabled={busy} className="w-full sm:w-auto">
              {isFestive ? t("invite.festive.join") : moved ? tp("invite.join") : t("invite.join")}
            </Button>
          ) : (
            <Button asChild className="w-full sm:w-auto">
              <Link
                to="/join"
                search={{ next: `/l/${code}`, mode: "create" }}
                onClick={() => rememberPendingLeague(code)}
              >
                {isFestive ? t("invite.festive.signup") : t("invite.signup")}
              </Link>
            </Button>
          )}
        </div>
        {moved && <p className="mt-4 text-xs text-white/60">{tp("invite.scoring")}</p>}
        <p className="mt-4 text-xs text-white/60">{t("page.privacy")}</p>
      </section>
      <ReferralOfferCard leagueCode={code} className="mx-auto mt-6 max-w-xl" />
      <RgNotice variant="compact" className="mt-8" />
    </AppShell>
  );
}
