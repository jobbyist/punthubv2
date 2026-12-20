import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { ADMIN_LEGACY_ROUTE, ADMIN_NAVIGATION } from "./admin-navigation";

const routeFiles = [
  "admin.tsx",
  "admin.index.tsx",
  "admin.members.tsx",
  "admin.growth.tsx",
  "admin.football.tsx",
  "admin.punt-ai.tsx",
  "admin.product.tsx",
  "admin.platform.tsx",
  "admin.security.tsx",
];

describe("Admin 2.0 navigation registry", () => {
  it("defines the eight approved workspaces with unique destinations", () => {
    expect(ADMIN_NAVIGATION).toHaveLength(8);
    expect(new Set(ADMIN_NAVIGATION.map((item) => item.to)).size).toBe(8);
    expect(ADMIN_NAVIGATION.map((item) => item.label)).toEqual([
      "Dashboard",
      "Members & Community",
      "Marketing & Growth",
      "Football Operations",
      "PUNT AI",
      "Product & Engagement",
      "Platform & Integrations",
      "Administration & Security",
    ]);
  });

  it("maps every legacy admin destination to an existing workspace", () => {
    const destinations = new Set(ADMIN_NAVIGATION.map((item) => item.to));
    expect(Object.values(ADMIN_LEGACY_ROUTE).every((to) => destinations.has(to))).toBe(true);
    expect(Object.keys(ADMIN_LEGACY_ROUTE).length).toBeGreaterThan(30);
  });

  it("has a route file for every primary workspace", () => {
    for (const file of routeFiles) {
      expect(existsSync(join(__dirname, "../routes", file)), file).toBe(true);
    }
  });
});
