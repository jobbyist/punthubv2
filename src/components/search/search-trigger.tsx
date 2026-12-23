import { Search } from "lucide-react";
import { useTranslation } from "react-i18next";

import { openSiteSearch } from "@/lib/search-index";

/** Header search: an icon button that opens the site search dialog. */
export function SearchTrigger() {
  const { t } = useTranslation("nav");
  return (
    <button
      type="button"
      onClick={() => openSiteSearch()}
      aria-label={t("search.open")}
      aria-haspopup="dialog"
      className="grid size-11 shrink-0 place-items-center rounded-full bg-card text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      <Search className="size-[18px]" />
    </button>
  );
}
