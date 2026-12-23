import { Star } from "lucide-react";

import { FeatureLogo } from "@/components/feature/feature-logo";

/** The PuntPoints wordmark, a sibling of the PuntPicks one: rounded green mark, Montserrat display type. */
export function PuntPointsLogo({
  onInk = false,
  className,
}: {
  onInk?: boolean;
  className?: string;
}) {
  return (
    <FeatureLogo Icon={Star} lead="Punt" accent="Points" onInk={onInk} className={className} />
  );
}
