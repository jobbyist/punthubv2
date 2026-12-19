import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { ALLOWED_PROPERTY_KEYS, EVENT_NAME_PATTERN } from "./analytics-events";
import {
  forgetPendingLeague,
  joinedPercent,
  pendingLeague,
  poolErrorKey,
  poolInviteUrl,
  POOL_COMPETITIONS,
  POOL_ERROR_KEYS,
  POOL_EVENTS,
  POOL_MESSAGES,
  POOL_ORIGINS,
  POOL_SIZES,
  rememberPendingLeague,
  shouldNudge,
} from "./pool-move";
import { flattenStrings } from "./translations";

const SRC = join(import.meta.dirname, "..");

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return sources(full);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [full] : [];
  });
}
const code = sources(SRC)
  .map((f) => readFileSync(f, "utf8"))
  .join("\n");

function strings(locale: string): Record<string, string> {
  return flattenStrings(
    JSON.parse(readFileSync(join(SRC, "locales", locale, "pools.json"), "utf8")),
  ) as Record<string, string>;
}

function memoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("pool move links and messages", () => {
  it("tags the invite link with plain campaign labels only", () => {
    const url = poolInviteUrl("ABCD234", "move");
    expect(url).toBe(
      "https://puntr.co.za/l/ABCD234?utm_source=whatsapp&utm_medium=pool_move&utm_campaign=bring_your_pool&utm_content=move",
    );
  });

  it("has English and Afrikaans copy for every option a template key builds", () => {
    for (const locale of ["en-ZA", "af"]) {
      const s = strings(locale);
      for (const o of POOL_ORIGINS) expect(s[`origin.${o}`], `${locale} origin.${o}`).toBeTruthy();
      for (const z of POOL_SIZES) expect(s[`size.${z}`], `${locale} size.${z}`).toBeTruthy();
      for (const c of POOL_COMPETITIONS)
        expect(s[`competitions.${c.key}`], `${locale} competitions.${c.key}`).toBeTruthy();
      for (const m of POOL_MESSAGES)
        expect(s[`message.${m}`], `${locale} message.${m}`).toBeTruthy();
      for (const e of POOL_ERROR_KEYS)
        expect(s[`errors.${e}`], `${locale} errors.${e}`).toBeTruthy();
    }
  });

  it("keeps rival names out of member-facing copy", () => {
    for (const locale of ["en-ZA", "af"]) {
      const all = Object.values(strings(locale)).join(" ").toLowerCase();
      for (const rival of [
        "superbru",
        "hollywoodbets",
        "betway predictor",
        "fantasy premier league",
        "fpl",
      ]) {
        expect(all, `${locale} mentions ${rival}`).not.toContain(rival);
      }
    }
  });

  it("messages carry only the pool name, a count and the link", () => {
    const s = strings("en-ZA");
    for (const m of POOL_MESSAGES) {
      const vars = [...(s[`message.${m}`] ?? "").matchAll(/\{\{(\w+)\}\}/g)].map((x) => x[1]);
      for (const v of vars) expect(["name", "url", "count"]).toContain(v);
    }
  });
});

describe("pool move errors", () => {
  it("maps the server's pool messages", () => {
    expect(poolErrorKey("Choose where your pool runs now")).toBe("origin");
    expect(poolErrorKey("Choose your pool size")).toBe("size");
    expect(poolErrorKey("Pool name: 3 to 30 characters")).toBe("name");
    expect(poolErrorKey("You can move up to 2 pools a week")).toBe("weekly");
    expect(poolErrorKey("You can be in up to 3 leagues")).toBeNull();
  });
});

describe("captain progress", () => {
  it("caps the joined share between 0 and 100", () => {
    expect(joinedPercent(5, 20)).toBe(25);
    expect(joinedPercent(30, 20)).toBe(100);
    expect(joinedPercent(3, null)).toBe(0);
  });

  it("nudges after 48 hours while fewer than half have joined", () => {
    const moved = "2026-12-19T10:00:00Z";
    const base = {
      joined: 4,
      expected: 20,
      joined_48h: 1,
      moved_at: moved,
      origin: "whatsapp_sheet",
    };
    expect(shouldNudge(base, new Date("2026-12-20T10:00:00Z"))).toBe(false);
    expect(shouldNudge(base, new Date("2026-12-21T10:00:01Z"))).toBe(true);
    expect(shouldNudge({ ...base, joined: 10 }, new Date("2026-12-22T10:00:00Z"))).toBe(false);
    expect(shouldNudge({ ...base, moved_at: null }, new Date("2026-12-22T10:00:00Z"))).toBe(false);
  });
});

describe("pending invite", () => {
  it("keeps a valid code for 24 hours, then forgets it", () => {
    vi.stubGlobal("window", { localStorage: memoryStorage() });
    const t0 = new Date("2026-12-19T10:00:00Z");
    rememberPendingLeague("ABCD234", t0);
    expect(pendingLeague(new Date("2026-12-20T09:59:00Z"))).toBe("ABCD234");
    expect(pendingLeague(new Date("2026-12-20T10:00:01Z"))).toBeNull();
    expect(pendingLeague(new Date("2026-12-20T09:00:00Z"))).toBeNull();
  });

  it("clears an unreadable entry", () => {
    const storage = memoryStorage();
    vi.stubGlobal("window", { localStorage: storage });
    storage.setItem("puntr:pending-league", "{not json");
    expect(pendingLeague()).toBeNull();
    expect(storage.getItem("puntr:pending-league")).toBeNull();
  });

  it("ignores codes that are not league invite codes and clears on request", () => {
    vi.stubGlobal("window", { localStorage: memoryStorage() });
    rememberPendingLeague("not-a-code");
    expect(pendingLeague()).toBeNull();
    rememberPendingLeague("ABCD234");
    forgetPendingLeague();
    expect(pendingLeague()).toBeNull();
  });
});

describe("pool move analytics", () => {
  it("every event name is valid and fired through trackEvent", () => {
    for (const e of POOL_EVENTS) {
      expect(e).toMatch(EVENT_NAME_PATTERN);
      expect(code, e).toMatch(new RegExp(`trackEvent\\(\\s*"${e}"`));
    }
  });

  it("inline payloads use only allow-listed property keys", () => {
    for (const e of POOL_EVENTS) {
      const calls = code.matchAll(new RegExp(`trackEvent\\(\\s*"${e}"\\s*,\\s*\\{([^}]*)\\}`, "g"));
      for (const [, body] of calls) {
        const keys = (body ?? "")
          .split(",")
          .map((part) => part.split(":")[0]?.trim() ?? "")
          .filter(Boolean);
        for (const k of keys)
          expect(ALLOWED_PROPERTY_KEYS as readonly string[], `${e}.${k}`).toContain(k);
      }
    }
  });
});
