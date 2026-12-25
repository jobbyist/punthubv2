import { PenLine } from "lucide-react";

import { FeatureLogo } from "@/components/feature/feature-logo";

/** The PuntPicks wordmark: a rounded green mark and Montserrat display type. `onInk` for dark panels. */
export function PuntPicksLogo({
  onInk = false,
  className,
}: {
  onInk?: boolean;
  className?: string;
}) {
  return (
    <FeatureLogo
      Icon={PenLine}
      lead="Punt"
      accent="Picks"
      onInk={onInk}
      {...(className ? { className } : {})}
    />
  );
}
