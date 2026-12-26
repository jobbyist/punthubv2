import { Link, useRouterState } from "@tanstack/react-router";
import { ArrowUpRight, ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { PitchLines } from "@/components/feature/feature-hero";
import { LanguageSwitcher } from "@/components/language-switcher";
import { LogoShuffle } from "@/components/logo-shuffle";
import { HELPLINE_DISPLAY, HELPLINE_TEL, RgNotice } from "@/components/rg-notice";
import { useSession } from "@/components/session";
import { SocialLinks } from "@/components/social-links";
import { FOOTER_GROUPS, openLinks } from "@/lib/nav";

const linkClass =
  "inline-flex min-h-11 items-center text-[15px] text-pitch-muted transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-volt lg:min-h-9";

/** One dark close to every page: the brand line and the next step, then every page, then the legal lines. */
export function SiteFooter() {
  const { t } = useTranslation("nav");
  const { t: tRg } = useTranslation("rg");
  const { isSignedIn } = useSession();
  const path = useRouterState({ select: (s) => s.location.pathname });
  // The bottom navigation floats over the page, so the footer leaves room for it on phones.
  const dockVisible = isSignedIn || (path !== "/join" && !path.startsWith("/admin"));

  return (
    <footer className="mt-10">
      <div className="px-4 pb-6 sm:px-6">
        <RgNotice />
      </div>
      <div className="pb-6">
        <LogoShuffle />
      </div>

      <div
        className={`stage relative isolate overflow-hidden rounded-t-[2rem] ${dockVisible ? "pb-28 lg:pb-8" : "pb-8"}`}
      >
        <PitchLines className="opacity-70" />
        <div className="mx-auto max-w-[1400px] px-5 sm:px-6">
          <div className="flex flex-col gap-6 py-12 lg:flex-row lg:items-end lg:justify-between lg:py-16">
            <p className="max-w-[16ch] text-balance font-display text-[40px] font-black leading-[0.98] tracking-[-0.045em] text-white sm:text-[72px]">
              {t("footer.closing.line")}
            </p>
            <Link
              to={isSignedIn ? "/discover" : "/join"}
              className="inline-flex min-h-14 w-fit items-center gap-2 rounded-2xl bg-volt px-7 text-base font-bold text-volt-ink transition-transform active:scale-[0.98]"
            >
              {t(isSignedIn ? "footer.closing.pick" : "footer.closing.join")}
              <ArrowUpRight className="size-5" aria-hidden />
            </Link>
          </div>

          <div className="grid border-t border-pitch-line lg:grid-cols-[repeat(4,1fr)_1.2fr] lg:gap-8 lg:py-10">
            {FOOTER_GROUPS.map((group) => (
              <FooterGroup key={group.key} title={t(`menu.group.${group.key}`)}>
                {openLinks(group.items, undefined).map(({ key, to }) => (
                  <li key={key}>
                    <Link to={to} className={linkClass}>
                      {t(`menu.item.${key}`)}
                    </Link>
                  </li>
                ))}
              </FooterGroup>
            ))}
            <div className="flex flex-col gap-4 py-6 lg:py-0">
              <SocialLinks
                className="flex-wrap"
                iconClassName="size-4"
                itemClassName="grid size-11 place-items-center rounded-full bg-pitch-raised text-white transition-colors hover:bg-volt hover:text-volt-ink"
              />
              <LanguageSwitcher />
              <Link
                to="/feedback"
                className="w-fit text-[15px] font-bold text-volt underline-offset-4 hover:underline"
              >
                {t("footer.closing.feedback")}
              </Link>
              <p className="max-w-xs text-sm leading-relaxed text-pitch-muted">
                {t("footer.closing.apps")}
              </p>
            </div>
          </div>

          <div className="space-y-3 border-t border-pitch-line pt-6 text-sm leading-relaxed text-pitch-muted">
            <p>
              {tRg("footer.promote")} {tRg("footer.helpline")}{" "}
              <a href={HELPLINE_TEL} className="font-bold text-white tnum">
                {HELPLINE_DISPLAY}
              </a>
            </p>
            <p className="max-w-4xl text-[13px]">{t("footer.trademark")}</p>
            <p>{t("footer.copyright")}</p>
          </div>
        </div>
      </div>
    </footer>
  );
}

/** Open columns on wide screens; on phones each group folds, so the footer stays short. */
function FooterGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <details className="group border-b border-pitch-line lg:hidden">
        <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between font-display text-base font-extrabold text-white [&::-webkit-details-marker]:hidden">
          {title}
          <ChevronDown
            className="size-5 text-pitch-muted transition-transform group-open:rotate-180"
            aria-hidden
          />
        </summary>
        <ul className="grid grid-cols-2 gap-x-4 pb-4">{children}</ul>
      </details>
      <div className="hidden lg:block">
        <h2 className="text-base text-white">{title}</h2>
        <ul className="mt-3">{children}</ul>
      </div>
    </>
  );
}
