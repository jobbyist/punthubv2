import type { ComponentType, ReactNode } from "react";

import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { cn } from "@/lib/utils";

/** The one bottom sheet every Messages panel uses: full width on phones, a centred card from the bottom on desktop. */
export function MessageSheet({
  open,
  onClose,
  title,
  lead,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  lead?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Drawer open={open} onOpenChange={(o) => !o && onClose()}>
      <DrawerContent className="mx-auto max-h-[92dvh] max-w-lg pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <DrawerHeader className="px-5 pt-5 text-left">
          <DrawerTitle className="font-display text-2xl font-extrabold leading-tight">
            {title}
          </DrawerTitle>
          <DrawerDescription className={lead ? "leading-relaxed" : "sr-only"}>
            {lead ?? title}
          </DrawerDescription>
        </DrawerHeader>
        <div className="overflow-y-auto px-5 pb-2">{children}</div>
      </DrawerContent>
    </Drawer>
  );
}

/** One row in an options sheet. */
export function SheetAction({
  Icon,
  label,
  danger = false,
  onSelect,
}: {
  Icon: ComponentType<{ className?: string }>;
  label: string;
  danger?: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "flex min-h-14 w-full items-center gap-4 rounded-2xl px-3 text-left text-base font-semibold transition-colors hover:bg-muted",
        danger && "text-destructive",
      )}
    >
      <Icon className="size-5 shrink-0" aria-hidden="true" />
      {label}
    </button>
  );
}
