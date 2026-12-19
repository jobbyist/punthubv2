import { useEffect, type RefObject } from "react";

import { trackEvent } from "@/lib/analytics";

/**
 * Reading analytics for a NO PUNT INTENDED. issue (owner, 19 Dec 2026). Sends, once per page view and only with
 * analytics consent (trackEvent checks it): each section seen, how far down the issue the reader got (25, 50, 75
 * and 100%), and how long they stayed, rounded to 15-second steps. Payload keys are ones the event store keeps:
 * `slug`, `position`, `step`, `duration_ms`, `source`. Nothing about the reader is sent.
 */
export function useNpiAnalytics(
  article: RefObject<HTMLElement | null>,
  slug: string,
  sectionIds: readonly string[],
  enabled: boolean,
) {
  const sections = sectionIds.join(",");

  // Sections seen.
  useEffect(() => {
    if (!enabled || typeof IntersectionObserver === "undefined") return;
    const seen = new Set<string>();
    const ids = sections.split(",").filter(Boolean);
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const id = e.target.id.replace(/^sec-/, "");
          if (seen.has(id)) continue;
          seen.add(id);
          trackEvent("npi_section_viewed", {
            slug,
            position: ids.indexOf(id) + 1,
            source: id,
          });
          io.unobserve(e.target);
        }
      },
      { threshold: 0.35 },
    );
    for (const id of ids) {
      const el = document.getElementById(`sec-${id}`);
      if (el) io.observe(el);
    }
    return () => io.disconnect();
  }, [slug, sections, enabled]);

  // Scroll depth and time on the issue.
  useEffect(() => {
    if (!enabled) return;
    const started = Date.now();
    const sent = new Set<number>();
    const onScroll = () => {
      const el = article.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const total = rect.height - window.innerHeight;
      const done = total <= 0 ? 1 : Math.min(1, Math.max(0, -rect.top / total));
      for (const step of [25, 50, 75, 100]) {
        if (done * 100 >= step && !sent.has(step)) {
          sent.add(step);
          trackEvent("npi_read_progress", { slug, step });
        }
      }
    };
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      const ms = Date.now() - started;
      if (ms < 5000) return;
      trackEvent("npi_read_time", { slug, duration_ms: Math.round(ms / 15000) * 15000 });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pagehide", finish);
    onScroll();
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pagehide", finish);
      finish();
    };
  }, [article, slug, enabled]);
}
