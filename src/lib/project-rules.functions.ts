import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { PROJECT_RULE_CATEGORIES, PROJECT_RULE_SEVERITIES } from "@/lib/project-rules";
import type { ProjectRule, ProjectRuleInput } from "@/lib/project-rules";

type Ctx = { supabase: SupabaseClient; userId: string };
type Row = Record<string, unknown>;
type Fail = { ok: false; message: string };
const FORBIDDEN: Fail = { ok: false, message: "Admin only." };
const str = (v: unknown) => (typeof v === "string" ? v : "");

async function adminDb(context: Ctx): Promise<SupabaseClient | null> {
  const { data } = await context.supabase.rpc("is_admin");
  if (data !== true) return null;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as unknown as SupabaseClient;
}

function toRule(r: Row): ProjectRule {
  return {
    id: str(r["id"]),
    title: str(r["title"]),
    body: str(r["body"]),
    category: str(r["category"]) as ProjectRule["category"],
    severity: str(r["severity"]) as ProjectRule["severity"],
    active: r["active"] === true,
    source: str(r["source"]) as ProjectRule["source"],
    decidedOn: (r["decided_on"] as string | null) ?? null,
    sortOrder: Number(r["sort_order"] ?? 1000),
    updatedAt: str(r["updated_at"]),
  };
}

function validate(input: ProjectRuleInput): string | null {
  const title = input.title?.trim() ?? "";
  const body = input.body?.trim() ?? "";
  if (title.length < 3 || title.length > 160) return "Title must be 3 to 160 characters.";
  if (body.length < 3 || body.length > 4000) return "Rule text must be 3 to 4000 characters.";
  if (!PROJECT_RULE_CATEGORIES.includes(input.category)) return "Unknown category.";
  if (!PROJECT_RULE_SEVERITIES.includes(input.severity)) return "Unknown severity.";
  return null;
}

export const adminListProjectRules = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<ProjectRule[] | null> => {
    const db = await adminDb(context as Ctx);
    if (!db) return null;
    const { data, error } = await db
      .from("project_rules")
      .select("id,title,body,category,severity,active,source,decided_on,sort_order,updated_at")
      .order("active", { ascending: false })
      .order("category", { ascending: true })
      .order("sort_order", { ascending: true });
    if (error) throw new Error("Project rules unavailable: " + error.message);
    return ((data ?? []) as Row[]).map(toRule);
  });

export const adminSaveProjectRule = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { id?: string; rule: ProjectRuleInput }) => input)
  .handler(async ({ context, data }): Promise<{ ok: true; rule: ProjectRule } | Fail> => {
    const db = await adminDb(context as Ctx);
    if (!db) return FORBIDDEN;
    const problem = validate(data.rule);
    if (problem) return { ok: false, message: problem };
    const row = {
      title: data.rule.title.trim(),
      body: data.rule.body.trim(),
      category: data.rule.category,
      severity: data.rule.severity,
      active: data.rule.active,
      source: data.id ? undefined : "owner",
      decided_on: data.rule.active ? new Date().toISOString().slice(0, 10) : null,
    };
    const query = data.id
      ? db.from("project_rules").update(row).eq("id", data.id)
      : db.from("project_rules").insert({ ...row, sort_order: 900 });
    const { data: saved, error } = await query.select().single();
    if (error) return { ok: false, message: error.message };
    await db.from("admin_audit_log").insert({
      actor_id: (context as Ctx).userId,
      action: data.id ? "update:project_rule" : "create:project_rule",
      detail: { rule_id: (saved as Row)["id"], title: row.title, active: row.active },
    });
    return { ok: true, rule: toRule(saved as Row) };
  });

export const adminDeleteProjectRule = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { id: string }) => input)
  .handler(async ({ context, data }): Promise<{ ok: true } | Fail> => {
    const db = await adminDb(context as Ctx);
    if (!db) return FORBIDDEN;
    const { data: gone, error } = await db
      .from("project_rules")
      .delete()
      .eq("id", data.id)
      .select("title")
      .single();
    if (error) return { ok: false, message: error.message };
    await db.from("admin_audit_log").insert({
      actor_id: (context as Ctx).userId,
      action: "delete:project_rule",
      detail: { rule_id: data.id, title: str((gone as Row)["title"]) },
    });
    return { ok: true };
  });
