import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import {
  AUDITED_SWITCH_TABLES,
  AUDIT_OPERATIONS,
} from "@/components/admin/release-control-admin";
import adminEn from "@/locales/en-ZA/admin.json";

describe("Switch audit log", () => {
  const audit = adminEn.release.audit as {
    tables: Record<string, string>;
    ops: Record<string, string>;
  };

  it("has copy for every audited table and operation", () => {
    for (const t of AUDITED_SWITCH_TABLES) expect(audit.tables[t], t).toBeTruthy();
    for (const o of AUDIT_OPERATIONS) expect(audit.ops[o], o).toBeTruthy();
  });

  it("attaches the trigger to exactly the tables the tab lists", () => {
    const sql = readFileSync(
      join(import.meta.dirname, "../../../supabase/migrations/20261218160000_switch_audit_log.sql"),
      "utf8",
    );
    const list = /foreach t in array array\[([^\]]+)\]/.exec(sql)?.[1] ?? "";
    const tables = [...list.matchAll(/'([a-z_]+)'/g)].map((m) => m[1]);
    expect(tables.sort()).toEqual([...AUDITED_SWITCH_TABLES].sort());
  });

  it("keeps the log admin-only and append-only", () => {
    const sql = readFileSync(
      join(import.meta.dirname, "../../../supabase/migrations/20261218160000_switch_audit_log.sql"),
      "utf8",
    );
    expect(sql).toContain("enable row level security");
    expect(sql).toContain("using (public.is_admin())");
    expect(sql).toMatch(/grant select on public\.switch_audit_log to authenticated/);
    expect(sql).not.toMatch(/grant (insert|update|delete)[^;]*switch_audit_log to authenticated/);
  });
});
