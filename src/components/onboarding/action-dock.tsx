import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * The step's main button, pinned to the bottom of the screen on frosted glass so nobody has to scroll to find it.
 * Rendered on document.body because the step card is animated with a transform, which would trap a fixed element.
 */
export function ActionDock({ children }: { children: ReactNode }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return (
    <>
      <div aria-hidden className="h-24" />
      {mounted &&
        createPortal(
          <div className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
            <div className="rounded-2xl mx-auto max-w-xl border border-border bg-background/75 p-3 shadow-2xl backdrop-blur-md">
              {children}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
