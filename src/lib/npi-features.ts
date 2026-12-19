/**
 * Puntr features that a NO PUNT INTENDED. issue can point to between its paragraphs (owner, 19 Dec 2026). An issue
 * places them as `{ type: "feature", feature, text? }` blocks; `text` is the issue's own line for that spot, and the
 * card falls back to the feature's standard line. Titles and standard lines are in common.json under
 * `npi.mag.feature.<key>`.
 */
export const NPI_FEATURES = {
  matchday: { to: "/discover" },
  leagues: { to: "/leagues" },
  slips: { to: "/slips" },
  tools: { to: "/tools" },
  tipsterSupport: { to: "/tipster-support" },
  leaderboards: { to: "/leaderboards" },
  duels: { to: "/duels" },
  puntPoints: { to: "/puntpoints" },
  pools: { to: "/pools" },
  forum: { to: "/forum" },
  responsiblePlay: { to: "/responsible-play" },
} as const;

export type NpiFeatureKey = keyof typeof NPI_FEATURES;

export const NPI_FEATURE_KEYS = Object.keys(NPI_FEATURES) as NpiFeatureKey[];

export function isNpiFeature(v: unknown): v is NpiFeatureKey {
  return typeof v === "string" && Object.prototype.hasOwnProperty.call(NPI_FEATURES, v);
}
