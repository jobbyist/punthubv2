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
import {
  ARENA_OPENS_AT,
  ARENA_SHOWCASE,
  beforeOpening,
  extraStages,
  type ArenaExtra,
} from "@/lib/arena-showcase";
import { openArenaExtras, openArenaSports } from "@/lib/fantasy-access";
import type { ArenaSport } from "@/lib/fantasy-rules";
import { createI18n } from "@/lib/i18n";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
vi.mock("@/components/session", () => ({ useSession: () => ({ loading: false, profile: null }) }));

const BEFORE = Date.parse("2026-12-27T12:00:00+02:00");
const page = (
  open: ArenaSport[],
  soon: boolean,
  locale?: "en-ZA" | "af",
  extras: ArenaExtra[] = [],
  now = soon ? BEFORE : Date.parse("2026-12-30T12:00:00+02:00"),
) => draw(() => <ArenaLanding open={open} soon={soon} extras={extraStages(extras, now)} />, locale);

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

  it("dates Story Mode, Face-Off and rare cards until 12:00 on the day, then goes by their own switches", async () => {
    const shown = async (extras: ArenaExtra[], now: number) => {
      const html = await page(["soccer"], true, "en-ZA", extras, now);
      return ["Opens Monday 28 December", "Open now", "Coming soon"].map(
        (label) => html.split(`>${label}<`).length - 1,
      );
    };
    // Each label shows twice: in the link under the hero and in its own section.
    expect(await shown([], BEFORE)).toEqual([6, 0, 0]);
    expect(await shown([], Date.parse(ARENA_OPENS_AT))).toEqual([0, 0, 6]);
    expect(await shown(["story"], Date.parse(ARENA_OPENS_AT))).toEqual([0, 2, 4]);
    expect(await shown(["story", "faceoff", "cards"], BEFORE)).toEqual([0, 6, 0]);
  });

  it("says what the extras cost, and never offers a way to buy cards", async () => {
    const html = await page(["soccer"], false, "en-ZA", ["story", "faceoff", "cards"]);
    expect(html).toContain("Full version, 5 credits");
    expect(html).toContain("You get 3 free entries, then it's 1 credit a match");
    // Episode 1 has no animated scenes yet.
    expect(html).not.toMatch(/animated/i);
    for (const points of [">80<", ">500<", ">600<"]) expect(html).toContain(points);
    expect(html).toContain("Buying and selling is coming soon");
    expect(html).not.toMatch(/no prize/i);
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

  it("reads the open extras the same way", async () => {
    rpc.mockResolvedValueOnce({ data: ["cards", "chess"], error: null });
    expect(await openArenaExtras()).toEqual(["cards"]);
    // The function is not in the database yet.
    rpc.mockResolvedValueOnce({ data: null, error: new Error("not found") });
    expect(await openArenaExtras()).toEqual([]);
  });
});
