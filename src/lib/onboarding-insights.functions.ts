import type { SupabaseClient } from "@supabase/supabase-js";
import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export interface OnboardingInsightRow {
  label: string;
  members: number;
}

/** Admin: what members did during sign-up, from the first-party events they consented to. Counts only. */
export const adminOnboardingInsights = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => {
    const days = Number((input as { days?: unknown } | null)?.days);
    return { days: [7, 30, 90].includes(days) ? days : 30 };
  })
  .handler(async ({ data, context }): Promise<OnboardingInsightRow[] | null> => {
    const { data: ok } = await context.supabase.rpc("is_admin");
    if (ok !== true) return null;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const since = new Date(Date.now() - data.days * 86_400_000).toISOString();
    const { data: rows, error } = await (supabaseAdmin as unknown as SupabaseClient)
      .from("campaign_events")
      .select("event, visitor, user_id, properties")
      .in("event", ["onboarding_step", "onboarding_favourite", "team_followed", "plan_selected"])
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(10000);
    if (error) throw new Error(error.message);
    const people = new Map<string, Set<string>>();
    for (const row of rows ?? []) {
      const p = (row.properties ?? {}) as Record<string, unknown>;
      const detail = [p["step"] ?? p["kind"] ?? p["source"] ?? p["plan"], p["action"] ?? p["what"]]
        .filter(Boolean)
        .join(" · ");
      const label = detail ? `${row.event} · ${detail}` : String(row.event);
      const set = people.get(label) ?? new Set<string>();
      set.add(String(row.user_id ?? row.visitor));
      people.set(label, set);
    }
    return [...people]
      .map(([label, set]) => ({ label, members: set.size }))
      .sort((a, b) => b.members - a.members)
      .slice(0, 60);
  });
