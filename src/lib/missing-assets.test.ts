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
  const css = "https://puntr.co.za/assets/styles-abc.css";

  function boot({ ok = true, now = 800, store = new Map<string, string>() } = {}) {
    vi.useFakeTimers();
    let onError: (e: unknown) => void = () => {};
    const reload = vi.fn();
    const fetcher = vi.fn(async (_url: string, _init?: RequestInit) => ({ ok }));
    new Function(
      "addEventListener",
      "sessionStorage",
      "location",
      "fetch",
      "performance",
      ASSET_RECOVERY_SCRIPT,
    )(
      (_type: string, fn: (e: unknown) => void, capture: boolean) => {
        expect(capture).toBe(true);
        onError = fn;
      },
      {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
      },
      { origin: "https://puntr.co.za", reload },
      fetcher,
      { now: () => now },
    );
    const fail = async (target: unknown) => {
      onError({ target });
      await vi.advanceTimersByTimeAsync(300);
    };
    return { fail, reload, fetcher, store };
  }

  it("fetches past the saved copy, then reloads once", async () => {
    const page = boot();
    await page.fail({ tagName: "LINK", href: css });
    expect(page.fetcher).toHaveBeenCalledWith(css, { cache: "reload" });
    expect(page.reload).toHaveBeenCalledTimes(1);

    const again = boot({ store: page.store });
    await again.fail({ tagName: "LINK", href: css });
    expect(again.fetcher).not.toHaveBeenCalled();
    expect(again.reload).not.toHaveBeenCalled();
  });

  it("waits for a file that is still going live", async () => {
    const page = boot({ ok: false });
    page.fetcher.mockResolvedValueOnce({ ok: false }).mockResolvedValueOnce({ ok: true });
    await page.fail({ tagName: "LINK", href: css });
    expect(page.reload).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(2_500);
    expect(page.fetcher).toHaveBeenCalledTimes(2);
    expect(page.reload).toHaveBeenCalledTimes(1);
  });

  it("does not reload when the file is really gone, or late in the visit", async () => {
    const gone = boot({ ok: false });
    await gone.fail({ tagName: "SCRIPT", src: "https://puntr.co.za/assets/index-abc.js" });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(gone.fetcher).toHaveBeenCalledTimes(5);
    expect(gone.reload).not.toHaveBeenCalled();

    const late = boot({ now: 60_000 });
    await late.fail({ tagName: "LINK", href: css });
    expect(late.fetcher).toHaveBeenCalledTimes(1);
    expect(late.reload).not.toHaveBeenCalled();
  });

  it("ignores pictures, other sites and script errors", async () => {
    const page = boot();
    await page.fail({ tagName: "IMG", src: "https://puntr.co.za/assets/a.png" });
    await page.fail({ tagName: "SCRIPT", src: "https://example.com/assets/a.js" });
    await page.fail(undefined);
    expect(page.fetcher).not.toHaveBeenCalled();
    expect(page.reload).not.toHaveBeenCalled();
  });
});
