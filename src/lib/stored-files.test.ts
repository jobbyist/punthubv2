import { beforeEach, describe, expect, it, vi } from "vitest";

const { rpc, createSignedUrl, from } = vi.hoisted(() => {
  const createSignedUrl = vi.fn();
  const getPublicUrl = (path: string) => ({ data: { publicUrl: `https://x/public/${path}` } });
  return { rpc: vi.fn(), createSignedUrl, from: vi.fn(() => ({ createSignedUrl, getPublicUrl })) };
});
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc, storage: { from } } }));

import { listStoredFiles, openStoredFile, pageRange } from "./stored-files";

const file = { bucket: "puntr-internal-documents", path: "design/a.pdf", file: "a.pdf" };

describe("stored files", () => {
  const assign = vi.fn();
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("window", { location: { assign } });
  });

  it("lists a page with one database call and asks storage for nothing", async () => {
    rpc.mockResolvedValue({ data: { total: 331, folders: {}, files: [] }, error: null });
    const page = await listStoredFiles("internal", ["design"], { query: "logo", page: 2 });
    expect(page.total).toBe(331);
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith("admin_stored_files", {
      p_library: "internal",
      p_folders: ["design"],
      p_query: "logo",
      p_limit: 50,
      p_offset: 100,
    });
    expect(from).not.toHaveBeenCalled();
  });
  it("fails once instead of trying again", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "timeout" } });
    await expect(listStoredFiles("internal", ["design"])).rejects.toThrow("timeout");
    expect(rpc).toHaveBeenCalledTimes(1);
  });
  it("makes a link only for the file that is opened", async () => {
    createSignedUrl.mockResolvedValue({ data: { signedUrl: "https://x/signed" }, error: null });
    expect(await openStoredFile(file)).toBe(true);
    expect(createSignedUrl).toHaveBeenCalledTimes(1);
    expect(createSignedUrl).toHaveBeenCalledWith("design/a.pdf", 300, { download: "a.pdf" });
    expect(assign).toHaveBeenCalledWith("https://x/signed");
    createSignedUrl.mockResolvedValue({ data: null, error: { message: "no" } });
    expect(await openStoredFile(file)).toBe(false);
    expect(assign).toHaveBeenCalledTimes(1);
  });
  it("opens a public file without a storage request", async () => {
    expect(await openStoredFile({ ...file, bucket: "puntr-fantasy-arena-public" })).toBe(true);
    expect(createSignedUrl).not.toHaveBeenCalled();
    expect(assign).toHaveBeenCalledWith("https://x/public/design/a.pdf");
  });
  it("describes the page", () => {
    expect(pageRange(331, 0)).toEqual({ label: "1 to 50 of 331", previous: false, next: true });
    expect(pageRange(331, 6)).toEqual({ label: "301 to 331 of 331", previous: true, next: false });
    expect(pageRange(50, 0).next).toBe(false);
  });
});
