export const AUTH_STATUSES = [
  "not_requested",
  "requested",
  "under_legal_review",
  "pending_signature",
  "authorized",
  "active_integration",
  "suspended",
  "expired",
  "revoked",
] as const;

export const DATA_CLASSES = [
  ["outcome", "Match outcomes"],
  ["historical_stat", "Historical statistics"],
  ["pre_match", "Pre-match information"],
  ["odds", "Operator prices and odds"],
  ["derived", "Predictions and derived features"],
] as const;

export const PERMISSIONS = [
  ["allow_ingest", "Ingest into PFIE"],
  ["allow_normalise", "Normalise and validate"],
  ["allow_training", "Model training"],
  ["allow_evaluation", "Model evaluation"],
  ["allow_combine", "Combine with other authorised datasets"],
  ["allow_derived", "Derive statistical features"],
  ["allow_commercial", "Use in commercial intelligence products"],
  ["allow_retention_after", "Retain in models or derived data after termination"],
  ["allow_redistribution", "Redistribute to others"],
] as const;

export const MAX_INGEST_BYTES = 512 * 1024;

/** The bearer key from an Authorization header, or null when it is not an ingestion key. */
export function ingestKey(header: string | null): string | null {
  const m = /^Bearer (pfk_[a-f0-9]{64})$/.exec(header ?? "");
  return m?.[1] ?? null;
}
