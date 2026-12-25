import { useTranslation } from "react-i18next";

import type { ArenaSport } from "@/lib/fantasy-rules";

/** "football", "football and rugby" or "football, rugby and basketball", for copy that names the open Arena sports. */
export function useArenaSportNames(open: readonly ArenaSport[]): string {
  const { t } = useTranslation("updates");
  const names = open.map((s) => t(`arena.${s}`));
  const last = names.pop() ?? "";
  return names.length ? t("arena.and", { list: names.join(", "), last }) : last;
}
