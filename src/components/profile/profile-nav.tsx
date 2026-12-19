import { useTranslation } from "react-i18next";
import { PROFILE_SECTIONS } from "@/lib/profile-nav";


/** Sticky jump links under the site header. Scrolls sideways on the narrowest phones; no JavaScript state. */
export function ProfileNav() {
  const { t } = useTranslation("account");
  return (
    <nav
      aria-label={t("record.profile.nav.label")}
      className="sticky top-[65px] z-30 -mx-4 mt-4 overflow-x-auto border-b border-border bg-background/90 px-4 backdrop-blur-xl sm:mx-0 sm:rounded-xl sm:border sm:px-2 lg:top-[73px]"
    >
      <ul className="flex min-w-max gap-1 py-2">
        {PROFILE_SECTIONS.map((id) => (
          <li key={id}>
            <a
              href={`#profile-${id}`}
              className="inline-flex h-10 items-center rounded-xl px-4 text-sm font-semibold text-muted-foreground transition-colors hover:bg-primary-soft hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {t(`record.profile.nav.${id}`)}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
