import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { renderToString } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ArenaLanding } from "@/components/fantasy-arena/arena-landing";
import { ARENA_SHOWCASE, arenaLineup } from "@/lib/arena-showcase";
import { openArenaSports } from "@/lib/fantasy-access";
import type { ArenaSport } from "@/lib/fantasy-rules";
import { createI18n } from "@/lib/i18n";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
vi.mock("@/components/session", () => ({ useSession: () => ({ loading: false, profile: null }) }));

async function page(sports: ArenaSport[], locale: "en-ZA" | "af" = "en-ZA") {
  const router = createRouter({
    routeTree: createRootRoute({ component: () => <ArenaLanding sports={sports} /> }),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  await router.load();
  const html = renderToString(
    <I18nextProvider i18n={createI18n(locale)}>
      <RouterProvider router={router as never} />
    </I18nextProvider>,
  );
  return html.replace(/<!-- -->/g, "").replaceAll("&#x27;", "'");
}

describe("public Fantasy Arena page", () => {
  it("names only football while rugby and basketball are closed", async () => {
    const html = await page(["soccer"]);
    expect(html).toContain("Six made-up South African clubs");
    expect(html).not.toMatch(/rugby|basketball|player-(rg|bk)-|aria-pressed/i);
  });

  it("shows a sport once it opens, and no other", async () => {
    const html = await page(["soccer", "rugby"]);
    expect(html).toContain("Football and rugby in one Arena");
    expect(html).toContain("Daily at 18:00");
    expect(html).not.toMatch(/basketball|player-bk-|Triple Threat/i);
  });

  it("shows all three sports, in both languages", async () => {
    for (const locale of ["en-ZA", "af"] as const) {
      const html = await page(["soccer", "rugby", "basketball"], locale);
      expect(html.match(/aria-pressed/g)).toHaveLength(3);
      for (const time of ["18:00", "19:00", "21:00"]) expect(html).toContain(time);
      expect(html).not.toMatch(/landing\.[a-z]|\{\{/);
    }
  });

  it("has six clubs and a player of each club for every sport", () => {
    for (const show of Object.values(ARENA_SHOWCASE)) {
      const clubs = show.clubs.map(([, name]) => name).sort();
      expect(clubs).toHaveLength(6);
      expect(show.players.map(([, , club]) => club).sort()).toEqual(clubs);
    }
    expect(arenaLineup(["soccer", "basketball"])).toBe("basketball");
  });
});

describe("openArenaSports", () => {
  afterEach(() => rpc.mockReset());

  it("reads the open sports, and falls back to football when the answer fails", async () => {
    rpc.mockResolvedValueOnce({ data: ["soccer", "rugby", "chess"], error: null });
    expect(await openArenaSports()).toEqual(["soccer", "rugby"]);
    rpc.mockResolvedValueOnce({ data: null, error: new Error("down") });
    expect(await openArenaSports()).toEqual(["soccer"]);
  });
});
