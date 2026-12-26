import { useTranslation } from "react-i18next";

import { isOffshorePartner } from "@/lib/offshore";

/** Licence note shown on every unit for a partner without a South African provincial licence. */
export function OffshoreNote({
  slug,
  name,
  className = "",
}: {
  slug: string | null;
  /** Names the bookmaker, where the note sits under more than one. */
  name?: string;
  className?: string;
}) {
  const { t } = useTranslation("affiliate");
  if (!isOffshorePartner(slug)) return null;
  return (
    <span
      className={`block text-xs font-semibold leading-snug text-amber-800 dark:text-amber-300 ${className}`}
    >
      {name ? `${name}: ` : ""}
      {t("ads.offshoreNote")}
    </span>
  );
}
