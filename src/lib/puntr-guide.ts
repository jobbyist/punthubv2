/**
 * "Your guide to Puntr": the pinned Newsroom article (19 Dec 2026) and the How it works toolkit section share this
 * list, so the two never drift apart. Every entry needs `howitworks.toolkit.items.<key>.title` and `.body` in
 * en-ZA and af (checked by puntr-guide.test.ts). Add a feature here when it goes live, and only then.
 */
export const GUIDE_SLUG = "guide-to-puntr";
export const GUIDE_VIDEO_URL = "/newsroom/puntr-guide-explainer.mp4";
export const GUIDE_VIDEO_POSTER = "/newsroom/puntr-guide-explainer-poster.jpg";

export const GUIDE_TOOLKIT = [
  { key: "hub", to: "/discover" },
  { key: "picks", to: "/fixtures" },
  { key: "puntAi", to: "/punt-ai" },
  { key: "puntPicks", to: "/puntpicks" },
  { key: "slips", to: "/betslip-converter" },
  { key: "leagues", to: "/leagues" },
  { key: "duels", to: "/duels" },
  { key: "tipster", to: "/tipster-support" },
  { key: "puntPoints", to: "/rewards" },
  { key: "plans", to: "/pricing" },
  { key: "control", to: "/responsible-play" },
] as const;

export type GuideToolkitKey = (typeof GUIDE_TOOLKIT)[number]["key"];
