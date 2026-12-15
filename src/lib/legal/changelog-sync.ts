import items from "./changelog-items.json";

export type ChangelogItem = { title: string; detail: string; priority: "low" | "medium" | "high" };

/** One row per docs/legal-changelog.md entry flagged for the attorney. Regenerate when the changelog grows. */
export const CHANGELOG_ITEMS = items as ChangelogItem[];

export const CHANGELOG_AREA = "Legal changelog";
export const CHANGELOG_SOURCE = "docs/legal-changelog.md";

/** Rows to insert: those whose title is not already in the tracker. Existing rows keep counsel's status and notes. */
export function missingChangelogItems(existingTitles: Iterable<string>): ChangelogItem[] {
  const have = new Set(existingTitles);
  return CHANGELOG_ITEMS.filter((i) => !have.has(i.title));
}
