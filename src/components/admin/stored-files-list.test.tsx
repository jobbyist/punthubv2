import { renderToString } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { state } = vi.hoisted(() => ({
  state: { current: { data: undefined as unknown, loading: true, failed: false } },
}));
vi.mock("@/hooks/use-async", () => ({ useAsync: () => state.current }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { StoredFilesList } from "./stored-files-list";

const folders = [
  { id: "design", label: "Design and marketing", note: "Mock-ups" },
  { id: "other", label: "Other" },
];
const html = () =>
  renderToString(
    <StoredFilesList
      library="internal"
      folders={folders}
      query=""
      tick={0}
      empty={<p>Nothing here</p>}
      actions={() => <button>Delete</button>}
    />,
  ).replaceAll("<!-- -->", "");
const page = (n: number, total: number) => ({
  total,
  folders: { design: total },
  files: Array.from({ length: n }, (_, i) => ({
    bucket: "b",
    path: `design/${i}.pdf`,
    folder: "design",
    file: `${i}.pdf`,
    created_at: null,
    size: 2048,
  })),
});

describe("StoredFilesList", () => {
  beforeEach(() => {
    state.current = { data: undefined, loading: false, failed: false };
  });
  it("shows a page, the full count and a way to the next page, and holds no file link", () => {
    state.current.data = page(50, 331);
    const out = html();
    expect(out).toContain("Design and marketing (331)");
    expect(out).toContain("1 to 50 of 331");
    expect(out).not.toContain("href=");
    expect(out.match(/Download/g)).toHaveLength(50);
  });
  it("leaves the pager out when everything fits", () => {
    state.current.data = page(3, 3);
    expect(html()).not.toContain("Next");
  });
  it("says when the list failed instead of showing an empty library", () => {
    state.current.failed = true;
    expect(html()).toContain("Try again");
    expect(html()).not.toContain("Nothing here");
  });
  it("shows the empty note", () => {
    state.current.data = page(0, 0);
    expect(html()).toContain("Nothing here");
  });
});
