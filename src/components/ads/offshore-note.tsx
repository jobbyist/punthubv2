import { useTranslation } from "react-i18next";

import { isOffshorePartner } from "@/lib/offshore";

/** Licence note shown on every unit for a partner without a South African provincial licence. */
export function OffshoreNote({
  slug,
  className = "",
}: {
  slug: string | null;
  className?: string;
}) {
  const { t } = useTranslation("affiliate");
  if (!isOffshorePartner(slug)) return null;
  return (
    <span
      className={`block text-[10px] font-semibold leading-snug text-amber-800 dark:text-amber-300 ${className}`}
    >
      {t("ads.offshoreNote")}
    </span>
  );
}
