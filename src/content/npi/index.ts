import type { NpiIssue } from "@/lib/npi-issue";

import { VOL_1 } from "./vol-1";
import { VOL_2 } from "./vol-2";
import { VOL_3 } from "./vol-3";
import { VOL_4 } from "./vol-4";
import { VOL_5 } from "./vol-5";
import { VOL_6 } from "./vol-6";
import { VOL_7 } from "./vol-7";

/**
 * The seed copy of each issue. The live words are in the `npi_issues` table (Admin > NO PUNT INTENDED edits them);
 * these files seeded it (supabase/migrations/20261219190100_npi_issues_seed.sql), drive the image and PDF scripts,
 * and let `bun run dev` with VITE_NPI_LOCAL=1 preview an issue before its row exists.
 */
export const BUNDLED_ISSUES: readonly NpiIssue[] = [
  VOL_1,
  VOL_2,
  VOL_3,
  VOL_4,
  VOL_5,
  VOL_6,
  VOL_7,
];
