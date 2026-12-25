import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

import { JOBS, runScheduled } from "../../cloudflare/cron.mjs";
import { isVideo, partOf } from "../../cloudflare/parts.mjs";
import { clientIp } from "./client-ip";

const root = new URL("../../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), "utf8");
const h = (values: Record<string, string>) => new Headers(values);

describe("clientIp", () => {
  it("on Vercel: the address Vercel sets, and never a Cloudflare header the caller sent", () => {
    expect(clientIp(h({ "x-real-ip": "197.97.145.145" }), false)).toBe("197.97.145.145");
    expect(clientIp(h({ "x-forwarded-for": "41.74.179.200, 10.0.0.1" }), false)).toBe(
      "41.74.179.200",
    );
    expect(clientIp(h({ "cf-connecting-ip": "197.97.145.145" }), false)).toBeNull();
  });

  it("on Cloudflare: only cf-connecting-ip, never an address the caller sent", () => {
    const spoofed = { "x-real-ip": "197.97.145.145", "x-forwarded-for": "197.97.145.145" };
    expect(clientIp(h({ ...spoofed, "cf-connecting-ip": "203.0.113.9" }), true)).toBe(
      "203.0.113.9",
    );
    expect(clientIp(h(spoofed), true)).toBeNull();
  });
});

describe("Cloudflare scheduled jobs", () => {
  const env = { CLOUDFLARE_CRONS: "on", CRON_SECRET: "test-value" };

  it("every time in wrangler.jsonc has a job, and the other way round", () => {
    const config = read("cloudflare/wrangler.jsonc")
      .replace(/^\s*\/\/.*$/gm, "")
      .replace(/,(?=\s*[\]}])/g, "");
    const crons = (JSON.parse(config) as { triggers: { crons: string[] } }).triggers.crons;
    expect([...crons].sort()).toEqual(Object.keys(JOBS).sort());
  });

  it("every job is a real route", () => {
    for (const path of Object.values(JOBS).flat()) {
      const file = path.split("?")[0]!.slice(1).replaceAll("/", ".");
      expect(existsSync(new URL(`src/routes/${file}.ts`, root)), path).toBe(true);
    }
  });

  it("covers Vercel's jobs, except the experiment that ended on 26 December 2026", () => {
    const vercel = (JSON.parse(read("vercel.json")) as { crons: { path: string }[] }).crons;
    const missing = vercel
      .map((c) => c.path)
      .filter((p) => !Object.values(JOBS).flat().includes(p));
    expect([...new Set(missing)]).toEqual(["/api/cron/synthetic-run"]);
  });

  it("does nothing until it is switched on, or without the secret", async () => {
    const calls: string[] = [];
    const app = (request: Request) => {
      calls.push(request.url);
      return new Response("{}");
    };
    await runScheduled("0 8 * * *", { CRON_SECRET: "test-value" }, app);
    await runScheduled("0 8 * * *", { CLOUDFLARE_CRONS: "on" }, app);
    expect(calls).toEqual([]);
  });

  it("says so in the log when a time has no job", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await runScheduled("1 2 3 4 *", env, () => new Response("{}"))).toEqual([]);
    expect(log).toHaveBeenCalledWith("scheduled time has no job", "1 2 3 4 *");
    log.mockRestore();
  });

  it("calls the job with the cron secret, and one failure does not stop the others", async () => {
    const seen: { url: string; auth: string | null }[] = [];
    const result = await runScheduled("0 8 * * *", env, (request) => {
      seen.push({ url: request.url, auth: request.headers.get("authorization") });
      return new Response("{}");
    });
    expect(seen).toEqual([
      { url: "https://puntr.co.za/api/cron/ai-community-daily", auth: "Bearer test-value" },
    ]);
    expect(result).toEqual([{ path: "/api/cron/ai-community-daily", status: 200 }]);
    await expect(
      runScheduled("0 8 * * *", env, () => {
        throw new Error("boom");
      }),
    ).resolves.toEqual([{ path: "/api/cron/ai-community-daily", status: 0 }]);
  });
});

describe("video in parts on Cloudflare", () => {
  const part = async (range: string | null) => {
    const res = await partOf(new Response("file", { headers: { "content-length": "4" } }), range);
    return [res.status, res.headers.get("content-range"), await res.text()];
  };

  it("sends the part an iPhone asks for", async () => {
    expect(await part("bytes=0-1")).toEqual([206, "bytes 0-1/4", "fi"]);
    expect(await part("bytes=2-")).toEqual([206, "bytes 2-3/4", "le"]);
    expect(await part("bytes=-1")).toEqual([206, "bytes 3-3/4", "e"]);
    expect(await part("bytes=9-")).toEqual([416, "bytes */4", ""]);
  });

  it("sends the whole file otherwise, and leaves errors alone", async () => {
    expect(await part(null)).toEqual([200, null, "file"]);
    expect(await part("bytes=0-1,2-3")).toEqual([200, null, "file"]);
    expect((await partOf(new Response("no", { status: 404 }), "bytes=0-1")).status).toBe(404);
  });

  it("is only used for video", () => {
    expect(isVideo("https://example.com/videos/a.mp4?v=1")).toBe(true);
    expect(isVideo("https://example.com/videos/mp4")).toBe(false);
  });
});
