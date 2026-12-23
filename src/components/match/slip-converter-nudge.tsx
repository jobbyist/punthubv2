import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useTranslation } from "react-i18next";

import { BetslipConverterMark } from "@/components/feature/feature-logo";
import { PingRing, Spotlight } from "@/components/motion/kit";
import { trackEvent } from "@/lib/analytics";
import { cn } from "@/lib/utils";

/**
 * A compact prompt that points members at the Betslip Converter from where they are making calls (the match
 * room, Discover). One line of value, one button; the button pulses gently until it is first noticed (never for
 * reduced motion). `source` goes to analytics so we can see which placement brings people to /slips.
 */
export function SlipConverterNudge({
  source,
  className,
}: {
  source: "match_room" | "discover";
  className?: string;
}) {
  const { t } = useTranslation("match");
  return (
    <Spotlight
      className={cn(
        "rounded-2xl border border-primary/25 bg-gradient-to-br from-primary-soft via-background to-background p-4 sm:p-5",
        className,
      )}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
          <BetslipConverterMark className="size-6" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold text-primary">{t("slipNudge.eyebrow")}</p>
          <h2 className="mt-0.5 text-base font-bold sm:text-lg">{t("slipNudge.title")}</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground sm:text-sm">
            {t("slipNudge.body")}
          </p>
        </div>
        <span className="relative shrink-0 self-stretch rounded-md sm:self-center">
          <Link
            to="/betslip-converter"
            onClick={() => trackEvent("slip_converter_nudge_clicked", { source })}
            className="group relative inline-flex h-11 w-full items-center justify-center gap-2 rounded-md bg-primary px-5 text-sm font-bold text-primary-foreground transition-colors hover:bg-primary/90 sm:w-auto"
          >
            {t("slipNudge.cta")}
            <ArrowRight
              className="size-4 transition-transform group-hover:translate-x-0.5"
              aria-hidden
            />
          </Link>
          <PingRing />
        </span>
      </div>
    </Spotlight>
  );
}
