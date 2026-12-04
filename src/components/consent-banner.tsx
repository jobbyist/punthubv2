import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Trans, useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
  CONSENT_BANNER_ATTR,
  CONSENT_BANNER_EVENT,
  CONSENT_OPEN_EVENT,
  hasCurrentConsent,
  readConsent,
  writeConsent,
  type ConsentPurpose,
} from "@/lib/consent";

const NONE: Record<ConsentPurpose, boolean> = {
  analytics: false,
  affiliate_tracking: false,
  pfie_learning: false,
};

/** First-visit privacy choices. Each purpose can be chosen on its own. Reject and Accept carry equal weight; nothing is pre-ticked. */
export function ConsentBanner() {
  const { t } = useTranslation("consent");
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState(false);
  const [picked, setPicked] = useState<Record<ConsentPurpose, boolean>>(NONE);

  useEffect(() => {
    if (!hasCurrentConsent()) setOpen(true);
    const reopen = () => {
      const current = readConsent();
      setPicked(
        current
          ? {
              analytics: current.analytics,
              affiliate_tracking: current.affiliate_tracking,
              pfie_learning: current.pfie_learning,
            }
          : NONE,
      );
      setOpen(true);
    };
    window.addEventListener(CONSENT_OPEN_EVENT, reopen);
    return () => window.removeEventListener(CONSENT_OPEN_EVENT, reopen);
  }, []);

  // Tell other overlays (install prompt, notification prompt) when the banner is on screen, so they wait for it.
  useEffect(() => {
    const root = document.documentElement;
    if (open) root.setAttribute(CONSENT_BANNER_ATTR, "open");
    else root.removeAttribute(CONSENT_BANNER_ATTR);
    window.dispatchEvent(new CustomEvent(CONSENT_BANNER_EVENT, { detail: { open } }));
  }, [open]);

  if (!open) return null;

  const save = (choice: Record<ConsentPurpose, boolean>) => {
    writeConsent(choice);
    setCustom(false);
    setOpen(false);
  };
  const choose = (on: boolean) =>
    save({ analytics: on, affiliate_tracking: on, pfie_learning: on });

  return (
    <div
      role="dialog"
      aria-label={t("banner.aria")}
      className="fixed inset-x-0 bottom-16 z-50 border-t border-border bg-background p-4 shadow-lg lg:bottom-0"
    >
      {custom && (
        <fieldset className="mx-auto mb-3 flex max-w-5xl flex-col gap-2 text-sm md:flex-row md:gap-6">
          <legend className="sr-only">{t("banner.aria")}</legend>
          {(Object.keys(NONE) as ConsentPurpose[]).map((purpose) => (
            <label key={purpose} className="flex items-center gap-2">
              <input
                type="checkbox"
                className="size-5 accent-primary"
                checked={picked[purpose]}
                onChange={(e) => setPicked((p) => ({ ...p, [purpose]: e.target.checked }))}
              />
              {t(`banner.purpose.${purpose}`)}
            </label>
          ))}
        </fieldset>
      )}
      <div className="mx-auto flex max-w-5xl flex-col gap-4 md:flex-row md:items-center">
        <p className="flex-1 text-sm">
          <Trans
            t={t}
            i18nKey="banner.body"
            components={{
              1: <Link to="/cookies" className="underline" />,
              2: <Link to="/privacy" className="underline" />,
            }}
          />
        </p>
        <div className="flex gap-3">
          <Button variant="outline" onClick={() => choose(false)}>
            {t("banner.reject")}
          </Button>
          <Button variant="outline" onClick={() => choose(true)}>
            {t("banner.accept")}
          </Button>
          {custom ? (
            <Button onClick={() => save(picked)}>{t("banner.save")}</Button>
          ) : (
            <Button variant="ghost" aria-expanded={false} onClick={() => setCustom(true)}>
              {t("banner.choose")}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
