import { NotificationPreferences } from "@/components/notification-preferences";
import { PushNotificationSettings } from "@/components/push-notification-settings";

/**
 * Body of the Discover "Manage alerts" drawer. Loaded on demand (React.lazy) the first time the drawer opens, so the
 * settings modules never sit in the /discover route's first render. It only reuses the existing Account components:
 * no settings of its own and no extra persistence.
 */
export default function DiscoverAlertsSettings({
  userId,
  onDirtyChange,
  onSaved,
}: {
  userId: string;
  onDirtyChange: (dirty: boolean) => void;
  onSaved: () => void;
}) {
  return (
    <div className="space-y-4">
      <PushNotificationSettings className="mt-0" />
      <NotificationPreferences
        userId={userId}
        className="mt-0"
        onDirtyChange={onDirtyChange}
        onSaved={onSaved}
        stickyActions
      />
    </div>
  );
}
