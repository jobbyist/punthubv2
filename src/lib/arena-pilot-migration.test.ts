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
    "20261225222000_arena_story_and_faceoff.sql",
  ),
  "utf8",
);
const code = sql.replace(/\/\*[\s\S]*?\*\//g, "").replace(/--.*$/gm, "");

describe("Fantasy Arena pilot migration", () => {
  const tables = [...sql.matchAll(/create table if not exists public\.(\w+)/g)].map((m) => m[1]);

  it("ships both features switched off", () => {
    expect(sql).toMatch(/\('fantasy_story_enabled',\s*'false'/);
    expect(sql).toMatch(/\('fantasy_faceoff_enabled',\s*'false'/);
  });

  it("locks every table: row-level security on and nothing granted to members", () => {
    expect(tables).toHaveLength(12);
    const loop = /foreach t in array array\[([\s\S]*?)\][\s\S]*?end loop/.exec(code)?.[0] ?? "";
    expect(loop).toContain("enable row level security");
    expect(loop).toMatch(/revoke all on (table )?public\.%I/);
    for (const t of tables) expect(loop).toContain(`'${t}'`);
    expect(code).not.toMatch(
      /grant [^;]* on (table )?public\.fantasy_[^;]* to (anon|authenticated)/i,
    );
    expect(code).not.toMatch(/create policy/i);
  });

  it("puts every member function behind the access, 18+ and break check", () => {
    const members = [
      ...code.matchAll(
        /create or replace function public\.(fantasy_(?:story|faceoff)\w*)\(([\s\S]*?)\$\$([\s\S]*?)\$\$/g,
      ),
    ].filter((m) => !["fantasy_story_versions_locked", "fantasy_story_publish"].includes(m[1]!));
    expect(members.length).toBeGreaterThanOrEqual(14);
    for (const m of members) expect(m[3], m[1]).toContain("private.arena_pilot_guard(");
  });

  it("charges the approved prices and gives nothing back but the entry", () => {
    expect(sql).toMatch(/'arena_episode'[^;]*\b5\b/);
    expect(sql).toMatch(/'faceoff_free_entries',\s*'3'/);
    expect(sql).toContain("interval '24 hours'");
    // No stake, prize or PuntPoints anywhere in the pilot.
    expect(code).not.toMatch(/puntpoints_ledger|point_ledger|award_puntpoints|voucher/i);
  });

  it("holds no story text: scenes, names and art are loaded privately", () => {
    // The publish function is the only writer, and it takes everything as arguments.
    const writes = [
      ...code.matchAll(/insert into public\.fantasy_story_(?:seasons|episodes|versions)[^;]*;/gi),
    ];
    expect(writes.length).toBeGreaterThan(0);
    for (const [w] of writes) expect(w).not.toMatch(/'[^']{3,}'/);
  });

  it("holds the open run while it starts over, so a finish in another tab is kept", () => {
    expect(code).toMatch(/status = 'playing' for update;/);
  });
});

describe("Face-Off fixes before it opens", () => {
  const fix = readFileSync(
    join(
      import.meta.dirname,
      "..",
      "..",
      "supabase",
      "migrations",
      "20261226010000_faceoff_missed_calls_and_export.sql",
    ),
    "utf8",
  );

  it("counts missed calls in a row, as the Terms say: a call that was made clears the count", () => {
    expect(fix).toMatch(/then f\.challenger_missed := 0; else f\.opponent_missed := 0;/);
    expect(fix).toMatch(/set challenger_missed = 0, opponent_missed = 0/);
    const terms = readFileSync(join(import.meta.dirname, "..", "routes", "terms.tsx"), "utf8");
    expect(terms.replace(/\s+/g, " ")).toContain("Missing two calls in a row ends the match");
  });

  it("puts every entry in the member's own data, and opens nothing", () => {
    expect(fix).toMatch(/'entries',[\s\S]*?fantasy_faceoff_entries where user_id = auth\.uid\(\)/);
    expect(fix).not.toMatch(/fantasy_faceoff_enabled|to anon/);
  });

  it("gives an unanswered challenge back by itself, and never ends a match nobody can reach", () => {
    const sweep = readFileSync(
      join(
        import.meta.dirname,
        "..",
        "..",
        "supabase",
        "migrations",
        "20261226013000_arena_story_faceoff_ready.sql",
      ),
      "utf8",
    );
    expect(sweep).toContain("cron.schedule('faceoff-sweep', '*/15 * * * *'");
    expect(sweep).toMatch(
      /status = 'active' and deadline <= now\(\) and private\.fantasy_setting\('fantasy_faceoff_enabled'\)/,
    );
    expect(sweep).not.toMatch(/'fantasy_(story|faceoff)_enabled',\s*'true'/);
  });
});
