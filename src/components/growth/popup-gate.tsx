import { useRouterState } from "@tanstack/react-router";
import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";

import { useSession } from "@/components/session";
import {
  loadPopupSettings,
  popupVerdict,
  readPopupHistory,
  recordPopupShown,
  type PopupRow,
} from "@/lib/popup-settings";

/** Which controlled pop-up is open now. The Festive League one outranks the others while it is on screen. */
let openKey: string | null = null;
const listeners = new Set<() => void>();
export function setOpenPopup(key: string | null) {
  openKey = key;
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const useOpenPopup = () =>
  useSyncExternalStore(
    subscribe,
    () => openKey,
    () => null,
  );

export function usePopupSettings(): PopupRow[] | null {
  const [rows, setRows] = useState<PopupRow[] | null>(null);
  useEffect(() => {
    let live = true;
    void loadPopupSettings().then((r) => live && setRows(r));
    return () => {
      live = false;
    };
  }, []);
  return rows;
}

/**
 * The gate for a pop-up that follows Admin > Pop-ups fully (audience, pages, dates, delay, frequency, daily cap).
 * `allowed` is false until the settings have loaded, and only turns true on the client.
 */
export function usePopupGate(key: string) {
  const rows = usePopupSettings();
  const { isSignedIn } = useSession();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const openNow = useOpenPopup();
  const [now] = useState(() => Date.now());
  const verdict = useMemo(
    () =>
      typeof window === "undefined"
        ? ({ allowed: false, reason: "server" } as const)
        : popupVerdict(rows, key, { signedIn: isSignedIn, path, now }, readPopupHistory(key, now)),
    [rows, key, isSignedIn, path, now],
  );
  return {
    allowed: verdict.allowed && (openNow === null || openNow === key),
    delayMs: verdict.allowed ? verdict.delayMs : 0,
    markShown: () => recordPopupShown(key),
  };
}

/**
 * Wraps a pop-up that keeps its own schedule. Admin > Pop-ups can still switch it off, set its audience, pages and
 * dates, and it stays hidden while the Festive League pop-up is on screen.
 */
export function PopupGate({ popupKey, children }: { popupKey: string; children: ReactNode }) {
  const rows = usePopupSettings();
  const { isSignedIn } = useSession();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const openNow = useOpenPopup();
  const verdict = popupVerdict(
    rows,
    popupKey,
    { signedIn: isSignedIn, path, now: Date.now() },
    {
      lastShown: null,
      shownThisSession: false,
      shownToday: 0,
    },
    { timing: false },
  );
  if (!verdict.allowed || (openNow !== null && openNow !== popupKey)) return null;
  return <>{children}</>;
}
