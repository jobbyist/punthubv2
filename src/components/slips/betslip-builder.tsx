import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import { AdSlot } from "@/components/ads/ad-units";
import { BetslipBuilderLogo } from "@/components/feature/feature-logo";
import { RgNotice } from "@/components/rg-notice";
import { BuilderBoard } from "@/components/slips/builder-board";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";

/** The Betslip Builder in a bottom sheet, opened from a match. `fixtureId` puts that match first. */
export function BuilderDrawer({
  open,
  onOpenChange,
  fixtureId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  fixtureId?: string | undefined;
}) {
  const { t } = useTranslation("slips");
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="z-[70] mx-auto max-h-[92dvh] w-full max-w-3xl bg-surface">
        <div className="mx-auto w-full max-w-2xl overflow-y-auto px-4 pb-8">
          <DrawerHeader className="px-0 text-left">
            <DrawerTitle>
              <BetslipBuilderLogo />
            </DrawerTitle>
            <DrawerDescription>{t("builder.lead")}</DrawerDescription>
          </DrawerHeader>
          <BuilderBoard fixtureId={fixtureId} stacked />
          <Link
            to="/betslip-builder"
            onClick={() => onOpenChange(false)}
            className="mt-4 inline-flex min-h-11 items-center text-sm font-semibold text-primary hover:underline"
          >
            {t("builder.fullPage")}
          </Link>
          <AdSlot placement="betslip-builder" format="banner" />
          <RgNotice variant="compact" />
        </div>
      </DrawerContent>
    </Drawer>
  );
}
