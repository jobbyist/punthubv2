import type { NpiIssue } from "@/lib/npi-issue";

import { VOL_1 } from "./vol-1";
import { VOL_2 } from "./vol-2";
import { VOL_3 } from "./vol-3";

/**
 * The seed copy of each issue. The live words are in the `npi_issues` table (Admin > NO PUNT INTENDED edits them);
 * these files seeded it (supabase/migrations/20261219190100_npi_issues_seed.sql), drive the image and PDF scripts,
 * and let `bun run dev` with VITE_NPI_LOCAL=1 preview an issue before its row exists.
 */
export const BUNDLED_ISSUES: readonly NpiIssue[] = [VOL_1, VOL_2, VOL_3];
