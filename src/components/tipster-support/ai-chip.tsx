import { useTranslation } from "react-i18next";

/** Small label wherever support is offered for an AI participant. */
export function AiChip() {
  const { t } = useTranslation("tipster");
  return (
    <span className="ml-2 inline-block border border-border px-1 align-middle text-[10px] font-semibold uppercase text-muted-foreground">
      {t("card.aiChip")}
    </span>
  );
}
