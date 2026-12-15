import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { EmptyState } from "@/components/empty-state";
import { AppShell } from "@/components/layout/app-shell";
import { RgNotice } from "@/components/rg-notice";
import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import { trackEvent } from "@/lib/analytics";
import { headT } from "@/lib/i18n/head";
import {
  fetchLeaguePreview,
  joinLeague,
  leagueErrorKey,
  LEAGUE_CODE,
  type LeaguePreview,
} from "@/lib/leagues-data";

export const Route = createFileRoute("/l/$code")({
  loader: async ({ params }) => {
    const code = params.code.toUpperCase();
    if (!LEAGUE_CODE.test(code)) throw notFound();
    const preview = await fetchLeaguePreview(code).catch(() => null);
    if (!preview) throw notFound();
    return { code, preview };
  },
  head: ({ match, loaderData }) => {
    const t = headT(match.context.locale, "leagues");
    const title = loaderData
      ? t("invite.metaTitle", { name: loaderData.preview.name })
      : t("meta.title");
    return {
      meta: [
        { title },
        { name: "description", content: t("invite.metaDescription") },
        { property: "og:title", content: title },
        { property: "og:description", content: t("invite.metaDescription") },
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
  const { code, preview } = Route.useLoaderData() as { code: string; preview: LeaguePreview };
  const { user } = useSession();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  async function join() {
    setBusy(true);
    try {
      const id = await joinLeague(code);
      trackEvent("league_joined", { via: "invite_link" });
      void navigate({ to: "/leagues/$leagueId", params: { leagueId: id } });
    } catch (err) {
      toast.error(t(`errors.${leagueErrorKey(err instanceof Error ? err.message : "")}`));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell>
      <section className="relative isolate mx-auto max-w-xl overflow-hidden rounded-[2rem] [clip-path:inset(0_round_2rem)] transform-gpu bg-[#0c100d] p-6 text-center text-white sm:p-10">
        <div className="pointer-events-none absolute -right-16 -top-20 -z-10 size-64 rounded-full bg-[#16A34A]/20 blur-3xl" />
        <p className="text-[10px] font-bold uppercase tracking-[.22em] text-[#4ADE80]">
          {t("invite.kicker")}
        </p>
        <h1 className="mt-3 font-display text-4xl font-black leading-[.95] tracking-[-.04em] text-white sm:text-5xl">
          {preview.name}
        </h1>
        <p className="mt-3 text-sm text-white/70">
          {t("invite.sub", { captain: preview.captain, count: preview.members })}
        </p>
        <p className="mt-4 text-sm text-white/70">{t("invite.promise")}</p>
        <div className="mt-6">
          {user ? (
            <Button onClick={() => void join()} disabled={busy} className="w-full sm:w-auto">
              {t("invite.join")}
            </Button>
          ) : (
            <Button asChild className="w-full sm:w-auto">
              <Link to="/join" search={{ next: `/l/${code}`, mode: "create" }}>
                {t("invite.signup")}
              </Link>
            </Button>
          )}
        </div>
      </section>
      <RgNotice variant="compact" className="mt-8" />
    </AppShell>
  );
}
