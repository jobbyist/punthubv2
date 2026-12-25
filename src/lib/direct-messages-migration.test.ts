import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  join(
    import.meta.dirname,
    "..",
    "..",
    "supabase",
    "migrations",
    "20261225060000_direct_messages.sql",
  ),
  "utf8",
);

describe("direct messages migration", () => {
  const tables = [...sql.matchAll(/create table if not exists public\.(\w+)/g)].map((m) => m[1]);

  it("creates the six tables and turns row-level security on for each", () => {
    expect(tables.sort()).toEqual(
      [
        "dm_blocks",
        "dm_messages",
        "dm_reports",
        "dm_settings",
        "dm_thread_state",
        "dm_threads",
      ].sort(),
    );
    for (const t of tables)
      expect(sql).toContain(`alter table public.${t} enable row level security`);
  });

  it("gives members read access only: no direct insert, update or delete", () => {
    expect(sql).not.toMatch(/grant (insert|delete)[^;]*to authenticated/i);
    expect(sql).not.toMatch(/grant select, insert/i);
  });

  it("ships switched off and never emails", () => {
    expect(sql).toContain("('dm_enabled', 'false')");
    const code = sql.replace(/--.*$/gm, "");
    expect(code).not.toMatch(/email_outbox|send_email|sms/i);
  });

  it("keeps humans only, 18+ and break checks in the one member check", () => {
    expect(sql).toContain("is_ai_participant");
    expect(sql).toContain("is_18_attested");
    expect(sql).toContain("responsible_play_locked");
  });

  it("blocks links, contact details, partners and promotion", () => {
    for (const code of [
      "dm_blocked_links",
      "dm_blocked_contact",
      "dm_blocked_partner",
      "dm_blocked_promo",
    ]) {
      expect(sql).toContain(code);
    }
  });
});
