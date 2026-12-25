import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { renderToString } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ArenaLanding, ArenaLandingInside } from "@/components/fantasy-arena/arena-landing";
import { ARENA_SHOWCASE, beforeOpening } from "@/lib/arena-showcase";
import { openArenaSports } from "@/lib/fantasy-access";
import type { ArenaSport } from "@/lib/fantasy-rules";
import { createI18n } from "@/lib/i18n";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
vi.mock("@/components/session", () => ({ useSession: () => ({ loading: false, profile: null }) }));

const page = (open: ArenaSport[], soon: boolean, locale?: "en-ZA" | "af") =>
  draw(() => <ArenaLanding open={open} soon={soon} />, locale);

async function draw(component: () => React.ReactNode, locale: "en-ZA" | "af" = "en-ZA") {
  const router = createRouter({
    routeTree: createRootRoute({ component }),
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
  it("shows all three sports, and says when a closed one opens", async () => {
    const html = await page([], true);
    expect(html.match(/aria-pressed/g)).toHaveLength(3);
    expect(html.match(/Opens 28 Dec/g)).toHaveLength(3);
    expect(html).toContain("Football opens on Monday 28 December");
    expect(html).not.toMatch(/Join free and play|Open the Arena/);
  });

  it("says a sport is open only once members can play it", async () => {
    const html = await page(["soccer", "rugby"], true);
    expect(html.match(/Opens 28 Dec/g)).toHaveLength(1);
    expect(html).toContain("Football, every day at 19:00");
  });

  it("gives no date once the opening day has passed", async () => {
    const html = await page([], false);
    expect(html).not.toContain("28 Dec");
    expect(html.match(/Opening soon/g)).toHaveLength(3);
    expect(beforeOpening(Date.parse("2026-12-28T21:59:00Z"))).toBe(true);
    expect(beforeOpening(Date.parse("2026-12-28T22:00:00Z"))).toBe(false);
  });

  it("draws for a guest who opens an address inside the Arena", async () => {
    const html = await draw(() => <ArenaLandingInside />);
    expect(html.match(/aria-pressed/g)).toHaveLength(3);
  });

  it("has every word in both languages", async () => {
    for (const locale of ["en-ZA", "af"] as const)
      for (const html of [await page([], true, locale), await page(["soccer"], false, locale)])
        expect(html).not.toMatch(/landing\.[a-z]|\{\{/);
  });

  it("has six clubs and a player of each club for every sport", () => {
    for (const show of Object.values(ARENA_SHOWCASE)) {
      const clubs = show.clubs.map(([, name]) => name).sort();
      expect(clubs).toHaveLength(6);
      expect(show.players.map(([, , club]) => club).sort()).toEqual(clubs);
    }
  });
});

describe("openArenaSports", () => {
  afterEach(() => rpc.mockReset());

  it("reads the open sports, and counts none as open when the answer fails", async () => {
    rpc.mockResolvedValueOnce({ data: ["soccer", "rugby", "chess"], error: null });
    expect(await openArenaSports()).toEqual(["soccer", "rugby"]);
    rpc.mockResolvedValueOnce({ data: null, error: new Error("down") });
    expect(await openArenaSports()).toEqual([]);
  });
});
