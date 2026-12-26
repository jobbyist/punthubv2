import { useTranslation } from "react-i18next";

/** The "Ad" label on every bookmaker placement in the new look. */
export function AdChip({ onColour = false }: { onColour?: boolean }) {
  const { t } = useTranslation("affiliate");
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-md border px-1.5 py-1 text-xs font-extrabold leading-none ${
        onColour ? "border-white/75 text-white" : "border-foreground/70 text-foreground"
      }`}
    >
      {t("panel.ad")}
    </span>
  );
}
