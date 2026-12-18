import { describe, expect, it } from "vitest";

import { COMMS_CHANNELS, COMMS_STATUSES } from "@/components/admin/release-control-admin";
import { FESTIVE_JOIN_PLACEMENTS } from "@/components/growth/festive-join-card";
import adminEn from "@/locales/en-ZA/admin.json";
import leaguesAf from "@/locales/af/leagues.json";
import leaguesEn from "@/locales/en-ZA/leagues.json";

describe("Festive join card copy", () => {
  it.each([
    ["en-ZA", leaguesEn],
    ["af", leaguesAf],
  ])("has a title for every placement in %s", (_locale, leagues) => {
    const titles = leagues.festive.join.title as Record<string, string>;
    for (const placement of FESTIVE_JOIN_PLACEMENTS) {
      expect(titles[placement], placement).toBeTruthy();
    }
  });
});

describe("Festive join placements", () => {
  it("includes the onboarding step", () => {
    expect(FESTIVE_JOIN_PLACEMENTS).toContain("onboarding");
  });
});

describe("Release control copy", () => {
  it("has copy for every channel and status", () => {
    const release = adminEn.release as {
      channel: Record<string, string>;
      statuses: Record<string, string>;
    };
    for (const c of COMMS_CHANNELS) expect(release.channel[c], c).toBeTruthy();
    for (const s of COMMS_STATUSES) expect(release.statuses[s], s).toBeTruthy();
  });
});
