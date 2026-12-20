import { useEffect, useState } from "react";

export interface VisualViewportState {
  /** Height of the part of the page that is actually visible (shrinks when the on-screen keyboard opens). */
  height: number | null;
  /** Space the keyboard (or browser chrome) takes from the bottom of the layout viewport, in px. */
  bottomInset: number;
  keyboardOpen: boolean;
}

const CLOSED: VisualViewportState = { height: null, bottomInset: 0, keyboardOpen: false };

/**
 * Tracks the visual viewport so fixed panels can stay above the on-screen keyboard (iOS Safari does not resize the
 * layout viewport when the keyboard opens). Only reports once `active` is true, so closed panels cost nothing.
 */
export function useVisualViewport(active: boolean): VisualViewportState {
  const [state, setState] = useState<VisualViewportState>(CLOSED);

  useEffect(() => {
    if (!active || typeof window === "undefined" || !window.visualViewport) {
      setState(CLOSED);
      return;
    }
    const vv = window.visualViewport;
    let frame = 0;
    const read = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const bottomInset = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
        // A keyboard is at least ~120px tall; smaller changes are browser toolbars sliding in and out.
        const keyboardOpen = bottomInset > 120;
        setState((prev) =>
          prev.height === Math.round(vv.height) &&
          prev.bottomInset === bottomInset &&
          prev.keyboardOpen === keyboardOpen
            ? prev
            : { height: Math.round(vv.height), bottomInset, keyboardOpen },
        );
      });
    };
    read();
    vv.addEventListener("resize", read);
    vv.addEventListener("scroll", read);
    window.addEventListener("resize", read);
    return () => {
      cancelAnimationFrame(frame);
      vv.removeEventListener("resize", read);
      vv.removeEventListener("scroll", read);
      window.removeEventListener("resize", read);
    };
  }, [active]);

  return state;
}
