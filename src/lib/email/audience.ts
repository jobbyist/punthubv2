/** Who may receive promotional email, on top of consent. Pure, so it is unit-tested. */

export interface PlayRow {
  user_id: string;
  status: string;
}

/** Members on a break or self-excluded. Matches the database: open until an admin reinstates the account. */
export function restrictedMembers(rows: PlayRow[]): Set<string> {
  return new Set(
    rows
      .filter((r) => r.status === "active" || r.status === "reinstatement_requested")
      .map((r) => r.user_id),
  );
}
