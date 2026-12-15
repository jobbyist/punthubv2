/** Admin > Attorney reviews: brings the legal changelog's flagged entries into the counsel tracker. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  CHANGELOG_AREA,
  CHANGELOG_SOURCE,
  missingChangelogItems,
} from "@/lib/legal/changelog-sync";

type Ctx = { supabase: SupabaseClient; userId: string };

export const syncLegalChangelog = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const ctx = context as unknown as Ctx;
    const { data: ok, error: adminErr } = await ctx.supabase.rpc("is_admin");
    if (adminErr || ok !== true) throw new Error("Admin permission required.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as unknown as SupabaseClient;
    const { data, error } = await db.from("legal_review_items").select("title");
    if (error) throw new Error(error.message);
    const missing = missingChangelogItems(
      ((data ?? []) as { title: string }[]).map((r) => r.title),
    );
    if (missing.length === 0) return { added: 0 };
    const { error: insErr } = await db.from("legal_review_items").insert(
      missing.map((i, n) => ({
        title: i.title,
        area: CHANGELOG_AREA,
        detail: i.detail,
        source_ref: CHANGELOG_SOURCE,
        priority: i.priority,
        status: "open",
        sort_order: 100 + n,
      })),
    );
    if (insErr) throw new Error(insErr.message);
    return { added: missing.length };
  });
