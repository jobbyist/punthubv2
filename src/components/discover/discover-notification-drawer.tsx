import { BellRing, X } from "lucide-react";

import { PushNotificationSettings } from "@/components/push-notification-settings";
import { NotificationPreferences } from "@/components/notification-preferences";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";

export function DiscoverNotificationDrawer({
  open,
  onOpenChange,
  userId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string;
}) {
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="mx-auto max-h-[92dvh] w-full max-w-2xl overflow-hidden rounded-t-2xl">
        <DrawerHeader className="shrink-0 border-b border-border px-5 pb-4 pt-3 text-left">
          <div className="flex items-start gap-3 pr-8">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
              <BellRing className="size-5" />
            </span>
            <div className="min-w-0">
              <DrawerTitle>Manage alerts</DrawerTitle>
              <DrawerDescription className="mt-1">
                Control push notifications, match alerts, delivery channels and quiet hours.
              </DrawerDescription>
            </div>
          </div>
          <DrawerClose asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="absolute right-4 top-3"
              aria-label="Close notification settings"
            >
              <X className="size-4" />
            </Button>
          </DrawerClose>
        </DrawerHeader>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-5">
          <PushNotificationSettings />
          <NotificationPreferences userId={userId} />
        </div>
      </DrawerContent>
    </Drawer>
  );
}
