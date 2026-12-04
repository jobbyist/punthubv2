import { useEffect, useRef } from "react";

/** Calls back once per key, when half of the element is on screen. */
export function useVisibleOnce<T extends Element>(key: string | null, onVisible: () => void) {
  const ref = useRef<T | null>(null);
  const seen = useRef<string | null>(null);
  const callback = useRef(onVisible);
  callback.current = onVisible;
  useEffect(() => {
    const el = ref.current;
    if (!key || !el || seen.current === key || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting && e.intersectionRatio >= 0.5)) {
          seen.current = key;
          callback.current();
          io.disconnect();
        }
      },
      { threshold: 0.5 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [key]);
  return ref;
}
