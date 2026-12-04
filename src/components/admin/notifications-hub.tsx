import { useTranslation } from "react-i18next";

import { NotificationsTab } from "@/components/admin/notifications-admin";
import { PushNotificationsAdmin } from "@/components/admin/push-notifications-admin";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

/** One place for everything that notifies members: the bell and login pop-ups, and web push. */
export function NotificationsHub() {
  const { t } = useTranslation("admin");
  return (
    <Tabs defaultValue="inApp">
      <TabsList>
        <TabsTrigger value="inApp">{t("notify.inApp")}</TabsTrigger>
        <TabsTrigger value="push">{t("tabs.push")}</TabsTrigger>
      </TabsList>
      <TabsContent value="inApp">
        <NotificationsTab />
      </TabsContent>
      <TabsContent value="push">
        <PushNotificationsAdmin />
      </TabsContent>
    </Tabs>
  );
}
