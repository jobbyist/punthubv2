import { useTranslation } from "react-i18next";

import { cn } from "@/lib/utils";

/** The small tag that identifies an account run by Puntr's AI. Show it wherever such an account appears. */
export function AiTag({ className }: { className?: string }) {
  const { t } = useTranslation("common");
  return (
    <abbr
      title={t("aiTagTitle")}
      aria-label={t("aiTagTitle")}
      className={cn(
        "inline-block border border-border px-1 align-middle text-[10px] font-semibold uppercase text-muted-foreground no-underline",
        className,
      )}
    >
      {t("aiTag")}
    </abbr>
  );
}
