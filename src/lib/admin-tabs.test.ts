import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(join(__dirname, "../routes/admin.index.tsx"), "utf8");
const start = source.indexOf("const TAB_GROUPS");
const end = source.indexOf("] as const;", start);
if (start === -1 || end === -1) throw new Error("TAB_GROUPS not found in admin.index.tsx");
const groups = source.slice(start, end);
const tabs = [...groups.matchAll(/items: \[([^\]]*)\]/g)].flatMap((match) =>
  [...match[1]!.matchAll(/"(\w+)"/g)].map((key) => key[1]),
);
const panels = [...source.matchAll(/<TabsContent value="(\w+)"/g)].map((match) => match[1]);

describe("admin tabs", () => {
  it("gives every tab in the navigation a panel, and no panel without a tab", () => {
    expect(tabs.length).toBeGreaterThan(20);
    expect([...panels].sort()).toEqual([...tabs].sort());
  });
});
