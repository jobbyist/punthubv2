import { miniLeaguesIsNew } from "@/lib/mini-leagues-new";
import { PuntAiLink } from "@/components/punt-ai";
import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { Logo } from "@/components/brand";
import { LanguageSwitcher } from "@/components/language-switcher";
import { LogoShuffle } from "@/components/logo-shuffle";
import { SocialLinks } from "@/components/social-links";
import { HELPLINE_DISPLAY, RgNotice } from "@/components/rg-notice";
import { useSession } from "@/components/session";
import { formatDateTime } from "@/lib/format";

const columns = [
  {
    key: "platform",
    links: [
      ["fixtures", "/fixtures"],
      ["results", "/results"],
      ["tables", "/tables"],
      ["competitionsDirectory", "/competitions"],
      ["pslHub", "/competitions/betway-premiership"],
      ["teams", "/teams"],
      ["roadmap", "/roadmap"],
      ["pricing", "/pricing"],
      ["systemStatus", "/status"],
    ],
  },
  {
    key: "communityCol",
    links: [
      ["discussions", "/forum"],
      ["duels", "/duels"],
      ["leagues", "/leagues"],
      ["leaderboards", "/leaderboards"],
      ["howItWorks", "/how-it-works"],
      ["puntPoints", "/puntpoints"],
      ["support", "/support"],
      ["referrals", "/referrals"],
      ["bookmakers", "/bookmakers"],
    ],
  },
  {
    key: "company",
    links: [
      ["about", "/about"],
      ["brandAmbassadors", "/brand-ambassadors"],
      ["terms", "/terms"],
      ["privacy", "/privacy"],
      ["cookies", "/cookies"],
      ["disclosures", "/affiliate-disclosure"],
      ["refunds", "/refunds"],
      ["responsiblePlay", "/responsible-play"],
    ],
  },
] as const;

function ComingSoonBadge({ store }: { store: "apple" | "google" }) {
  const { t } = useTranslation("nav");
  return (
    <div className="flex h-12 items-center gap-2.5 rounded-lg bg-ink px-3.5 text-ink-foreground">
      {store === "apple" ? (
        <svg viewBox="0 0 24 24" className="size-6" fill="currentColor" aria-hidden="true">
          <path d="M16.4 12.7c0-2.3 1.9-3.4 2-3.5-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.1-2.8.9-3.5.9s-1.8-.8-3-.8c-1.5 0-2.9.9-3.7 2.3-1.6 2.7-.4 6.8 1.1 9 .8 1.1 1.7 2.3 2.9 2.2 1.2 0 1.6-.7 3-.7s1.8.7 3 .7 2-1.1 2.8-2.2c.9-1.3 1.2-2.5 1.2-2.6 0 0-2.4-.9-2.4-3.5ZM14.2 5.8c.6-.8 1-1.9.9-3-.9 0-2 .6-2.7 1.4-.6.7-1.1 1.8-.9 2.9 1 .1 2-.5 2.7-1.3Z" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" className="size-6" fill="currentColor" aria-hidden="true">
          <path d="M3.6 2.3 13.4 12 3.6 21.7c-.4-.2-.6-.6-.6-1.1V3.4c0-.5.2-.9.6-1.1Zm11.2 10.5 2.6 2.6-9.6 5.5 7-8.1Zm0-1.6-7-8.1 9.6 5.5-2.6 2.6Zm3.9-1.6 2.4 1.4c.7.4.7 1.6 0 2l-2.4 1.4L15.9 12l2.8-2.4Z" />
        </svg>
      )}
      <span className="leading-tight">
        <span className="block text-[9px] uppercase tracking-wide opacity-80">
          {t("footer.store.comingSoonTo")}
        </span>
        <span className="block text-[13px] font-semibold">
          {store === "apple" ? t("footer.store.appStore") : t("footer.store.googlePlay")}
        </span>
      </span>
    </div>
  );
}

export function SiteFooter() {
  const { t } = useTranslation("nav");
  const { t: tRg } = useTranslation("rg");
  const { isSignedIn } = useSession();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const { t: tc } = useTranslation("common");
  const { t: tComp } = useTranslation("competitions");
  const [currentDateTime, setCurrentDateTime] = useState<string>("");

  useEffect(() => {
    const update = () => setCurrentDateTime(formatDateTime(new Date()));
    update();
    const interval = setInterval(update, 1_000);
    return () => clearInterval(interval);
  }, []);

  // Mirrors MobileNav: the dock shows for everyone except guests on /join and /admin; guests also get the join row.
  const dockVisible = isSignedIn || (path !== "/join" && !path.startsWith("/admin"));
  const guestBarVisible = !isSignedIn && !path.startsWith("/admin") && path !== "/join";

  return (
    <footer
      className={`mt-10 bg-surface ${
        dockVisible ? (guestBarVisible ? "pb-40 lg:pb-6" : "pb-28 lg:pb-0") : "pb-6"
      }`}
    >
      <div className="px-4 pb-8 sm:px-6">
        <RgNotice />
      </div>

      <div className="mx-auto max-w-[1400px] px-4 pb-8 text-center text-xs leading-relaxed text-muted-foreground sm:px-6">
        <p>{tRg("footer.promote")}</p>
        <p>
          {tRg("footer.helpline")}{" "}
          <span className="font-semibold text-foreground tnum">{HELPLINE_DISPLAY}</span>
        </p>
      </div>

      <div className="border-t border-border pt-8">
        <LogoShuffle />
      </div>

      <div className="border-t border-border">
        <div className="mx-auto grid max-w-[1400px] gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.3fr_repeat(3,1fr)_1.2fr]">
          <div>
            <Logo />
            <p className="mt-3 text-sm text-muted-foreground">{tc("brand.tagline")}</p>
            <div className="mt-5 rounded-xl border border-border bg-card p-4">
              <p className="text-sm font-bold">Help shape what Puntr becomes.</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Report issues, share ideas or tell us about your experience.
              </p>
              <Link
                to="/feedback"
                className="mt-3 inline-flex text-sm font-semibold text-primary hover:underline"
              >
                Send feedback{" "}
                <span aria-hidden="true" className="ml-1">
                  →
                </span>
              </Link>
            </div>
            <PuntAiLink className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold hover:text-primary" />
          </div>

          {columns.map((col) => (
            <div key={col.key}>
              <h4 className="font-display text-sm font-extrabold">{t(`footer.${col.key}`)}</h4>
              <ul className="mt-3 space-y-2">
                {col.links.map(([label, to]) => (
                  <li key={label}>
                    <Link
                      to={to}
                      className="text-sm text-muted-foreground transition-colors hover:text-primary"
                    >
                      {label === "systemStatus"
                        ? "System Status"
                        : label === "competitionsDirectory"
                          ? tComp("nav.directory")
                          : label === "pslHub"
                            ? tComp("nav.psl")
                            : t(`footer.link.${label}`)}
                      {label === "leagues" && miniLeaguesIsNew() && (
                        <span className="ml-2 bg-primary px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-primary-foreground">
                          {t("desktop.new")}
                        </span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div>
            <h4 className="font-display text-sm font-extrabold">{t("footer.followUs")}</h4>
            <SocialLinks className="mt-3" />
            <LanguageSwitcher className="mt-4" />
            <div className="mt-4 flex flex-wrap gap-2">
              <ComingSoonBadge store="apple" />
              <ComingSoonBadge store="google" />
            </div>
          </div>
        </div>

        <p className="border-t border-border py-5 text-center text-xs text-muted-foreground">
          <span className="mx-auto mb-2 block max-w-3xl px-4 sm:px-6">{t("footer.trademark")}</span>
          <span className="block">{t("footer.copyright")}</span>
          {currentDateTime && <span className="mt-2 block">{currentDateTime}</span>}
        </p>
      </div>
    </footer>
  );
}
