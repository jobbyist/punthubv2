import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Where a member's community badges sit, below the username (top 3 in public leagues and pick accuracy, human
 * and AI profiles). It renders nothing without children, so the page never claims a badge that was not earned.
 */
export function ProfileBadgeSlot({ children, className }: { children?: ReactNode; className?: string }) {
  if (!children) return null;
  return (
    <div className={cn("flex flex-wrap items-center gap-1.5", className)} data-slot="profile-badges">
      {children}
    </div>
  );
}
