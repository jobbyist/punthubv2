import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { SlipEditor } from "@/components/slips/slip-editor";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { fetchUpcomingFixtures, type UpcomingFixture } from "@/lib/fixtures";

/** The Betslip Converter without leaving the match: photo in, picks out at the member's own odds. */
export function SlipDrawer({
  open,
  onOpenChange,
  userId,
  onDone,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string;
  onDone: () => void;
}) {
  const { t } = useTranslation("match");
  const [fixtures, setFixtures] = useState<UpcomingFixture[]>([]);
  useEffect(() => {
    if (!open) return;
    let live = true;
    fetchUpcomingFixtures({ days: 14, limit: 400 })
      .then((rows) => {
        if (live)
          setFixtures(
            rows.filter(
              (f) => f.status === "scheduled" && Date.parse(f.kickoff_at) > Date.now() + 60_000,
            ),
          );
      })
      .catch((error: unknown) => console.warn("slip fixtures unavailable", error));
    return () => {
      live = false;
    };
  }, [open]);
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="z-[70] mx-auto max-h-[92dvh] w-full max-w-2xl rounded-t-[1.75rem]">
        <DrawerHeader className="px-5 pb-2 pt-5 text-left">
          <DrawerTitle className="font-display text-2xl font-extrabold">
            {t("picker.slip.drawerTitle")}
          </DrawerTitle>
          <DrawerDescription>{t("picker.slip.drawerBody")}</DrawerDescription>
        </DrawerHeader>
        <div className="overflow-y-auto px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
          <SlipEditor
            userId={userId}
            fixtures={fixtures}
            start="photo"
            onDone={() => {
              onOpenChange(false);
              onDone();
            }}
          />
        </div>
      </DrawerContent>
    </Drawer>
  );
}
