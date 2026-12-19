import { describe, expect, it } from "vitest";

import { isInAppBrowser, leagueCodeFromNext } from "./onboarding-arrival";

describe("isInAppBrowser", () => {
  it("spots the Facebook, Instagram and TikTok in-app browsers", () => {
    expect(
      isInAppBrowser(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 [FBAN/FBIOS;FBAV/440.0]",
      ),
    ).toBe(true);
    expect(
      isInAppBrowser(
        "Mozilla/5.0 (Linux; Android 14; SM-A146B) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36 Instagram 310.0.0",
      ),
    ).toBe(true);
    expect(
      isInAppBrowser("Mozilla/5.0 (Linux; Android 13) musical_ly_2023 BytedanceWebview/d8a21c6"),
    ).toBe(true);
  });

  it("leaves ordinary browsers alone", () => {
    expect(
      isInAppBrowser(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1",
      ),
    ).toBe(false);
    expect(isInAppBrowser("Mozilla/5.0 (Windows NT 10.0) Chrome/120 Safari/537.36")).toBe(false);
    expect(isInAppBrowser("")).toBe(false);
    expect(isInAppBrowser(undefined)).toBe(false);
  });
});

describe("leagueCodeFromNext", () => {
  it("reads a league invite path", () => {
    expect(leagueCodeFromNext("/l/ZN4R6ZF")).toBe("ZN4R6ZF");
    expect(leagueCodeFromNext("/l/zn4r6zf/")).toBe("ZN4R6ZF");
  });

  it("ignores everything else", () => {
    expect(leagueCodeFromNext("/discover")).toBeNull();
    expect(leagueCodeFromNext("/l/ZN4R6ZF?x=1")).toBeNull();
    expect(leagueCodeFromNext("/l/BAD")).toBeNull();
    expect(leagueCodeFromNext("//evil.example/l/ZN4R6ZF")).toBeNull();
    expect(leagueCodeFromNext(undefined)).toBeNull();
  });
});
