import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { DM_REPORT_REASONS } from "./direct-messages";
import { DM_PAUSE_DAYS } from "./direct-messages-admin";
import admin from "@/locales/en-ZA/admin.json";

const sql = readFileSync(
  join(import.meta.dirname, "../../supabase/migrations/20261225190000_direct_messages_admin.sql"),
  "utf8",
);

describe("Admin > Messages", () => {
  it("checks for an admin in every admin function", () => {
    const names = [...sql.matchAll(/create or replace function public\.(admin_dm_\w+)/g)];
    expect(names).toHaveLength(5);
    expect(sql.match(/if not public\.is_admin\(\) then/g)).toHaveLength(5);
  });
  it("never returns a message that was not reported", () => {
    expect(sql).not.toMatch(/dm_messages[^;]*\bbody\b/);
  });
  it("keeps report evidence when an account goes, and closes reports only through the logged function", () => {
    expect(sql.match(/on delete set null/g)).toHaveLength(2);
    expect(sql).toContain("revoke update on public.dm_reports from authenticated");
  });
  it("accepts the pauses the screen offers, and has copy for every reason", () => {
    expect(sql).toContain(`p_days not in (0, ${DM_PAUSE_DAYS.join(", ")})`);
    for (const r of DM_REPORT_REASONS)
      expect((admin.messages.reason as Record<string, string>)[r], r).toBeTruthy();
  });
});
