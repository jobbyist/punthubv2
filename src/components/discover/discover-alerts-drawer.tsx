import {
  Component,
  Suspense,
  lazy,
  useCallback,
  useState,
  type ErrorInfo,
  type ReactNode,
} from "react";
import { useTranslation } from "react-i18next";
import { BellRing, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";

/** A fresh lazy component per attempt, so Retry after a failed chunk load really fetches again. */
const loadSettings = () => lazy(() => import("@/components/discover/discover-alerts-settings"));

/**
 * Keeps a failure to load or render the settings inside the drawer, with a retry. It logs the real error and never
 * wraps the rest of Discover, so route-level problems still surface normally.
 */
class SettingsBoundary extends Component<
  { children: ReactNode; fallback: (retry: () => void) => ReactNode; onRetry: () => void },
  { failed: boolean }
> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error("Manage alerts drawer failed to load", error, info.componentStack);
  }
  retry = () => {
    this.props.onRetry();
    this.setState({ failed: false });
  };
  override render() {
    return this.state.failed ? this.props.fallback(this.retry) : this.props.children;
  }
}

/**
 * The Discover "Manage alerts" bottom sheet. Rendered only for signed-in members (the caller checks), and its body
 * mounts only while open, so preferences are read fresh each time it opens.
 */
export function DiscoverAlertsDrawer({
  open,
  onOpenChange,
  userId,
  onChanged,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string;
  /** Called after any saved change, so the Discover summary can refresh. */
  onChanged: () => void;
}) {
  const { t } = useTranslation("predictions");
  const [Settings, setSettings] = useState(loadSettings);
  const [dirty, setDirty] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);

  const close = useCallback(() => {
    setConfirmClose(false);
    setDirty(false);
    onOpenChange(false);
  }, [onOpenChange]);

  const handleDirty = useCallback((d: boolean) => {
    setDirty(d);
    if (!d) setConfirmClose(false);
  }, []);

  const requestClose = () => (dirty ? setConfirmClose(true) : close());

  return (
    <Drawer
      open={open}
      onOpenChange={(next) => (next ? onOpenChange(true) : requestClose())}
      shouldScaleBackground={false}
      // Move focus into the sheet on open (first control is the close button, so no keyboard pops up on phones).
      autoFocus
      // While edits are unsaved, swipe/escape/outside-tap would lose them: the close button asks first instead.
      dismissible={!dirty}
    >
      <DrawerContent
        // z-[70]: above floating docks (the Kickoff pass pill sits at z-[65]) so nothing covers the sheet's controls.
        className="z-[70] mx-auto flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl outline-none"
        aria-describedby="discover-alerts-drawer-desc"
      >
        <DrawerHeader className="relative shrink-0 border-b border-border px-5 pb-4 pt-3 text-left">
          <div className="flex items-start gap-3 pr-10">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
              <BellRing className="size-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <DrawerTitle className="font-display text-lg font-bold">
                {t("discover.alerts.drawer.title")}
              </DrawerTitle>
              <DrawerDescription id="discover-alerts-drawer-desc" className="mt-1">
                {t("discover.alerts.drawer.description")}
              </DrawerDescription>
            </div>
          </div>
          {dirty ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="absolute right-3 top-2"
              aria-label={t("discover.alerts.drawer.close")}
              onClick={requestClose}
            >
              <X className="size-4" />
            </Button>
          ) : (
            <DrawerClose asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute right-3 top-2"
                aria-label={t("discover.alerts.drawer.close")}
              >
                <X className="size-4" />
              </Button>
            </DrawerClose>
          )}
        </DrawerHeader>

        {confirmClose && (
          <div
            role="alertdialog"
            aria-labelledby="discover-alerts-unsaved"
            className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-amber-300 bg-amber-50 px-5 py-3 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200"
          >
            <span id="discover-alerts-unsaved">{t("discover.alerts.drawer.unsaved")}</span>
            <span className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => setConfirmClose(false)} autoFocus>
                {t("discover.alerts.drawer.keepEditing")}
              </Button>
              <Button size="sm" variant="ghost" onClick={close}>
                {t("discover.alerts.drawer.discard")}
              </Button>
            </span>
          </div>
        )}

        <div
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-5"
          data-testid="discover-alerts-drawer-body"
        >
          {open && (
            <SettingsBoundary
              // Updater form: store a fresh lazy component so Retry really re-imports the chunk.
              onRetry={() => setSettings(() => loadSettings())}
              fallback={(retry) => (
                <div role="alert" className="border border-border p-4 text-sm">
                  <p>{t("discover.alerts.drawer.loadError")}</p>
                  <Button className="mt-3" size="sm" variant="outline" onClick={retry}>
                    {t("discover.alerts.drawer.retry")}
                  </Button>
                </div>
              )}
            >
              <Suspense
                fallback={
                  <div
                    className="space-y-4"
                    aria-busy="true"
                    aria-label={t("discover.alerts.drawer.loading")}
                  >
                    <div className="h-32 animate-pulse rounded-xl bg-muted" />
                    <div className="h-72 animate-pulse rounded-xl bg-muted" />
                  </div>
                }
              >
                <Settings userId={userId} onDirtyChange={handleDirty} onSaved={onChanged} />
              </Suspense>
            </SettingsBoundary>
          )}
        </div>
      </DrawerContent>
    </Drawer>
  );
}
