import { useTranslation } from "react-i18next";

import { cn } from "@/lib/utils";

/**
 * The tag that identifies an account run by Puntr's AI. Show it wherever such an account appears.
 * Deliberately quiet (owner, 12 Dec 2026): borderless, about 9px, faded and raised like a superscript.
 * The tooltip and screen-reader label keep the full wording. Do not remove it.
 */
export function AiTag({ className }: { className?: string }) {
  const { t } = useTranslation("common");
  return (
    <abbr
      title={t("aiTagTitle")}
      aria-label={t("aiTagTitle")}
      className={cn(
        "ml-0.5 inline-block align-super text-[9px] font-medium uppercase leading-none tracking-wide text-muted-foreground/60 no-underline",
        className,
      )}
    >
      {t("aiTag")}
    </abbr>
  );
}
