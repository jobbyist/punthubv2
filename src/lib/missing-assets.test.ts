import { describe, expect, it, vi } from "vitest";

import { ASSET_RECOVERY_SCRIPT, neverKeepMissingAsset } from "./missing-assets";

const at = (path: string) => new Request(`https://puntr.co.za${path}`);
const cached = (status: number) =>
  new Response("x", {
    status,
    headers: { "cache-control": "public, max-age=31536000, immutable" },
  });

describe("neverKeepMissingAsset", () => {
  it("stops a missing or failing built file from being kept", async () => {
    for (const status of [404, 500, 503]) {
      const out = neverKeepMissingAsset(at("/assets/styles-abc.css"), cached(status));
      expect(out.status).toBe(status);
      expect(out.headers.get("cache-control")).toBe("no-store");
      expect(await out.text()).toBe("x");
    }
  });

  it("leaves good files and other pages alone", () => {
    const good = cached(200);
    expect(neverKeepMissingAsset(at("/assets/styles-abc.css"), good)).toBe(good);
    const page = cached(404);
    expect(neverKeepMissingAsset(at("/nope"), page)).toBe(page);
    expect(neverKeepMissingAsset(at("/newsroom/assets/x"), page)).toBe(page);
  });
});

describe("ASSET_RECOVERY_SCRIPT", () => {
  const origin = "https://puntr.co.za";
  const css = `${origin}/assets/styles-abc.css`;
  const chunk = `${origin}/assets/react-abc.js`;

  /**
   * `kept` are bad copies in the browser; `missingFor` is how many fresh requests still find nothing; `stuck` is a
   * network that keeps the bad answer itself, so only a new address reaches the file.
   */
  function boot({ kept = [] as string[], missingFor = 0, reloads = "", stuck = false } = {}) {
    vi.useFakeTimers();
    const on: Record<string, (e: unknown) => void> = {};
    const reload = vi.fn();
    const store = new Map(reloads ? [["puntr:asset-retry", reloads]] : []);
    const fresh: string[] = [];
    const bad = new Set(kept);
    // Chromium gives a stylesheet that was "not found" an empty sheet, not a missing one.
    const links = [css, chunk, "https://fonts.googleapis.com/css2"].map((href) => ({
      tagName: "LINK",
      href,
      sheet: { cssRules: bad.has(href) ? [] : [{}] },
    }));
    const listen = (type: string, fn: (e: unknown) => void) => (on[type] = fn);
    const page = {
      readyState: "loading",
      addEventListener: listen,
      querySelectorAll: (q: string) =>
        q.includes("stylesheet") ? links.filter((l) => l.href !== chunk) : links,
    };
    const fetcher = async (url: string, init?: RequestInit) => {
      if (url.includes("?v=")) return { ok: stuck };
      if (init?.cache !== "reload") return { ok: !bad.has(url) };
      fresh.push(url);
      return { ok: fresh.filter((u) => u === url).length > missingFor };
    };
    const names = ["addEventListener", "sessionStorage", "location", "fetch", "document"];
    new Function(...names, ASSET_RECOVERY_SCRIPT)(
      listen,
      {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
        removeItem: (k: string) => store.delete(k),
      },
      { origin, reload },
      fetcher,
      page,
    );
    /** The page has been read, but a slow picture may still be loading. */
    const read = async (ms = 500) => {
      page.readyState = "interactive";
      on["DOMContentLoaded"]!({});
      await vi.advanceTimersByTimeAsync(ms);
    };
    const load = async () => {
      page.readyState = "complete";
      on["load"]!({});
      await vi.advanceTimersByTimeAsync(500);
    };
    const fail = async (target: unknown) => {
      on["error"]!({ target });
      await vi.advanceTimersByTimeAsync(500);
    };
    return { read, load, fail, reload, fresh, store, bad, links };
  }

  it("repairs a stylesheet it never heard fail, without waiting for the whole page", async () => {
    const page = boot({ kept: [css] });
    await page.read();
    expect(page.fresh).toEqual([css]);
    expect(page.reload).toHaveBeenCalledTimes(1);
    expect(page.store.get("puntr:asset-retry")).toBe("1");
  });

  it("repairs a script that another script depends on", async () => {
    const page = boot({ kept: [chunk] });
    await page.fail({ tagName: "SCRIPT", src: `${origin}/assets/index-abc.js` });
    await page.read();
    expect(page.fresh).toEqual([chunk]);
    expect(page.reload).toHaveBeenCalledTimes(1);
  });

  it("does nothing on a healthy page, and clears the count", async () => {
    const page = boot({ reloads: "2" });
    await page.fail({ tagName: "IMG", src: `${origin}/assets/a.png` });
    await page.fail({ tagName: "SCRIPT", src: "https://example.com/assets/a.js" });
    await page.fail(undefined);
    await page.read();
    await page.load();
    expect(page.fresh).toEqual([]);
    expect(page.reload).not.toHaveBeenCalled();
    expect(page.store.size).toBe(0);
  });

  it("waits for a file that is still going live", async () => {
    const page = boot({ kept: [css], missingFor: 1 });
    await page.read();
    expect(page.reload).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(2_000);
    expect(page.reload).toHaveBeenCalledTimes(1);
  });

  it("loads the stylesheet from a new address when the network keeps the bad answer", async () => {
    const page = boot({ kept: [css, chunk], missingFor: 99, stuck: true, reloads: "2" });
    await page.read(60_000);
    expect(page.links[0]!.href).toMatch(/styles-abc\.css\?v=\d+$/);
    expect(page.links[1]!.href).toBe(chunk);
    expect(page.fresh.filter((u) => u === css)).toHaveLength(1);
    expect(page.reload).not.toHaveBeenCalled();
    expect(page.store.size).toBe(0);
  });

  it("never loops: a file that is gone, or a third reload, ends it", async () => {
    const gone = boot({ kept: [css], missingFor: 99 });
    await gone.read(60_000);
    expect(gone.fresh).toHaveLength(5);
    expect(gone.reload).not.toHaveBeenCalled();

    const spent = boot({ kept: [css], reloads: "3" });
    await spent.read();
    expect(spent.reload).not.toHaveBeenCalled();
  });

  it("reloads for a failure while the page is loading, but not later in the visit", async () => {
    const early = boot();
    await early.read();
    early.bad.add(chunk);
    await early.fail({ tagName: "LINK", href: chunk });
    expect(early.reload).toHaveBeenCalledTimes(1);

    const late = boot();
    await late.read();
    await late.load();
    late.bad.add(chunk);
    await late.fail({ tagName: "LINK", href: chunk });
    expect(late.fresh).toEqual([chunk]);
    expect(late.reload).not.toHaveBeenCalled();
  });
});
