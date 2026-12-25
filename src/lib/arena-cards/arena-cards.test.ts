import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { boostText, cardNumber, FLAT_PARTS, PARTS, readPack, unscramble } from "./pack";

const root = join(import.meta.dirname, "..", "..", "..");
const read = (...path: string[]) => readFileSync(join(root, ...path), "utf8");
const sql = read("supabase", "migrations", "20261226020000_arena_cards.sql");
const code = sql.replace(/\/\*[\s\S]*?\*\//g, "").replace(/--.*$/gm, "");

describe("card files", () => {
  const head = {
    v: 1,
    sport: "rugby",
    accent: "#fff",
    lo: [0, 0, 0],
    mid: [0, 0, 0],
    hi: [1, 1, 1],
    metal: [1, 1, 1],
    sizes: [1, 2, 3, 4, 5],
  };
  const pack = (sizes = head.sizes) => {
    const json = new TextEncoder().encode(JSON.stringify({ ...head, sizes }));
    const pictures = head.sizes.slice(0, sizes.length).reduce((sum, n) => sum + n, 0);
    const out = new Uint8Array(4 + json.length + pictures);
    new DataView(out.buffer).setUint32(0, json.length, true);
    out.set(json, 4);
    out.set(
      Array.from({ length: pictures }, (_, i) => i + 1),
      4 + json.length,
    );
    return unscramble(out);
  };
  it("unpacks every picture in order", () => {
    const { head: h, parts } = readPack(pack());
    expect(h.sport).toBe("rugby");
    expect(parts).toHaveLength(PARTS.length);
    expect(parts.map((p) => [...p])).toEqual([
      [1],
      [2, 3],
      [4, 5, 6],
      [7, 8, 9, 10],
      [11, 12, 13, 14, 15],
    ]);
  });
  it("refuses a file that is cut short", () => {
    expect(() => readPack(pack([1, 2, 3, 4, 9]))).toThrow();
  });
  it("opens a file with the two finished sides, and no other kind", () => {
    const file = pack([1, 2, 3, 4]);
    expect(readPack(file, FLAT_PARTS.length).parts).toHaveLength(4);
    expect(() => readPack(file)).toThrow();
  });
  it("says so when a file breaks off early", () => {
    expect(() => readPack(pack().slice(0, 2))).toThrow("cut short");
    expect(() => readPack(pack().slice(0, 20))).toThrow("cut short");
  });
  it("does not leave a picture's own first bytes in the file", () => {
    const riff = new TextEncoder().encode("RIFF....WEBP");
    expect(new TextDecoder("latin1").decode(unscramble(riff))).not.toMatch(/RIFF|WEBP/);
  });
  it("prints numbers and boosts as on the card", () => {
    expect(cardNumber(7)).toBe("007");
    expect(boostText(0.05)).toBe("+5%");
    expect(boostText(0.075)).toBe("+7.5%");
  });
});

describe("trading cards migration", () => {
  it("ships switched off, at the prices and boost the owner approved", () => {
    expect(sql).toMatch(/\('fantasy_cards_state', 'off'\)/);
    expect(sql).toMatch(/when 'rugby' then 500 when 'basketball' then 600 else 80/);
    expect(sql).toMatch(/boost numeric not null default 0\.05/);
  });
  it("keeps members out of the tables and behind the guard", () => {
    for (const t of ["fantasy_cards", "fantasy_card_holders"])
      expect(code).toContain(`alter table public.${t} enable row level security`);
    // One rule only, and it is for admins: the card files.
    expect(code.match(/create policy[^;]+;/gi)).toEqual([
      expect.stringMatching(
        /^create policy arena_cards_admin_all on storage\.objects for all to authenticated\s+using \(bucket_id = 'arena-cards' and public\.is_admin\(\)\)\s+with check \(bucket_id = 'arena-cards' and public\.is_admin\(\)\);$/,
      ),
    ]);
    for (const f of ["fantasy_my_cards", "fantasy_unlock_card"])
      expect(new RegExp(`function public\\.${f}\\([\\s\\S]*?\\$\\$;`).exec(code)?.[0]).toContain(
        "private.arena_cards_guard()",
      );
  });
  it("adds a boost to daily rounds only, fixed at kick-off", () => {
    expect(code).toMatch(/before insert on public\.fantasy_entries/);
    expect(code).toMatch(/where id = new\.round_id and kind = 'league'/);
  });
  it("never touches PuntPoints, credits or money", () => {
    expect(code).not.toMatch(/point_ledger|puntpoints_ledger|credit_ledger|take_credits|payfast/i);
  });
});

describe("what members read about cards", () => {
  it("offers no price, date or promise for buying and selling", () => {
    for (const locale of ["en-ZA", "af"]) {
      const { cards } = JSON.parse(read("src", "locales", locale, "fantasy-arena.json")) as {
        cards: { soon: string };
      };
      expect(cards.soon).not.toMatch(/\d|R\s?\d|value|profit|waarde|wins/i);
    }
  });
  it("never claims a card cannot be copied", () => {
    expect(
      JSON.stringify(JSON.parse(read("src", "locales", "en-ZA", "fantasy-arena.json")).cards),
    ).not.toMatch(/can't be (copied|saved)|cannot be (copied|saved)/i);
  });
});
