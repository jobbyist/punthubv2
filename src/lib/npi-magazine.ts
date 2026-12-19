import type { SupabaseClient } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";
import {
  NPI_ISSUE_COLUMNS,
  issueFromRow,
  type NpiIssue,
  type NpiIssueRow,
  type NpiStatus,
} from "@/lib/npi-issue";

const db = supabase as unknown as SupabaseClient;

export type LoadedIssue = NpiIssue & { id: string; status: NpiStatus };

/**
 * One issue by slug. Readers see it once it is live (row level security); an admin's own session also sees drafts and
 * scheduled issues, which is how Admin > NO PUNT INTENDED previews them.
 */
export async function fetchIssue(slug: string): Promise<LoadedIssue | null> {
  const { data, error } = await db
    .from("npi_issues")
    .select(NPI_ISSUE_COLUMNS)
    .eq("slug", slug)
    .maybeSingle();
  if (error || !data) return devIssue(slug);
  return issueFromRow(data as NpiIssueRow);
}

/** Live issues, newest first (for the landing page archive and the promo cards). */
export async function fetchLiveIssues(limit = 20): Promise<LoadedIssue[]> {
  const { data, error } = await db
    .from("npi_issues")
    .select(NPI_ISSUE_COLUMNS)
    .eq("status", "published")
    .lte("published_at", new Date().toISOString())
    .order("published_at", { ascending: false })
    .limit(limit);
  if (error || !data) return [];
  const out: LoadedIssue[] = [];
  for (const row of data as NpiIssueRow[]) {
    try {
      out.push(issueFromRow(row));
    } catch (e) {
      console.error(e);
    }
  }
  return out;
}

/**
 * Local preview only (`bun run dev` with VITE_NPI_LOCAL=1): renders the bundled seed copy when the database has no
 * row yet. Never in a production build.
 */
async function devIssue(slug: string): Promise<LoadedIssue | null> {
  if (!import.meta.env.DEV || import.meta.env["VITE_NPI_LOCAL"] !== "1") return null;
  const { BUNDLED_ISSUES } = await import("@/content/npi");
  const found = BUNDLED_ISSUES.find((i) => i.slug === slug);
  return found
    ? { ...found, id: "00000000-0000-4000-8000-00000000000" + found.volume, status: "published" }
    : null;
}
