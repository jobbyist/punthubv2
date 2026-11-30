import { useEffect } from "react";
import { useTranslation } from "react-i18next";

import { applyLiveCopy } from "@/lib/i18n/live-copy";
import { usePhase } from "@/lib/phase";

/** Switches site copy to its post-go-live wording at midnight SAST, in open tabs and on first load after launch. */
export function LiveCopy() {
  const { i18n } = useTranslation();
  const { launched } = usePhase();
  useEffect(() => {
    if (!launched) return;
    applyLiveCopy(i18n);
    // Re-render every translated component with the merged strings.
    void i18n.changeLanguage(i18n.language);
  }, [launched, i18n]);
  return null;
}
