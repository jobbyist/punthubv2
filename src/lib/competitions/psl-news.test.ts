import { describe, expect, it } from "vitest";

import {
  cleanHeadline,
  looksLikeArticle,
  PSL_NEWS_DOMAINS,
  PSL_NEWS_SITE_NAMES,
  selectHeadlines,
  siteName,
  trustedNewsDomain,
} from "./psl-news";

const now = new Date("2026-12-19T10:00:00Z");

describe("PSL news", () => {
  it("names every trusted site", () => {
    for (const d of PSL_NEWS_DOMAINS) expect(PSL_NEWS_SITE_NAMES[d]).toBeTruthy();
    expect(siteName("kickoff.com")).toBe("KickOff");
    expect(siteName("unknown.example")).toBe("unknown.example");
  });

  it("accepts only trusted https sites and their subdomains", () => {
    expect(trustedNewsDomain("https://www.kickoff.com/news/a-b-c")).toBe("kickoff.com");
    expect(trustedNewsDomain("https://sport.news24.com/x")).toBe("news24.com");
    expect(trustedNewsDomain("http://kickoff.com/x")).toBeNull();
    expect(trustedNewsDomain("https://kickoff.com.evil.example/x")).toBeNull();
    expect(trustedNewsDomain("https://notkickoff.com/x")).toBeNull();
    expect(trustedNewsDomain("not a url")).toBeNull();
  });

  it("skips listing and table pages", () => {
    expect(looksLikeArticle("https://kickoff.com/news/pirates-beat-chiefs-in-derby")).toBe(true);
    expect(looksLikeArticle("https://kickoff.com/tables/betway-premiership")).toBe(false);
    expect(looksLikeArticle("https://kickoff.com/tag/orlando-pirates-fc-news")).toBe(false);
    expect(looksLikeArticle("https://kickoff.com/news")).toBe(false);
  });

  it("tidies headlines", () => {
    expect(cleanHeadline("Pirates go top of the log  | KickOff")).toBe("Pirates go top of the log");
    expect(cleanHeadline("Short - Site")).toBe("Short - Site");
  });

  it("keeps trusted, dated, recent articles once each, newest first", () => {
    const rows = selectHeadlines(
      [
        {
          url: "https://kickoff.com/news/sundowns-win-again-at-home",
          title: "Sundowns win again at home | KickOff",
          publishedAt: "2026-12-17T08:00:00Z",
        },
        {
          url: "https://kickoff.com/news/sundowns-win-again-at-home#x",
          title: "Duplicate headline for this story",
          publishedAt: "2026-12-17T08:00:00Z",
        },
        {
          url: "https://iol.co.za/sport/soccer/pirates-sign-new-striker-today",
          title: "Pirates sign a new striker today",
          publishedAt: "2026-12-18T08:00:00Z",
        },
        {
          url: "https://betsite.example/news/pirates-odds-for-the-weekend",
          title: "Pirates odds for the weekend game",
          publishedAt: "2026-12-18T08:00:00Z",
        },
        {
          url: "https://iol.co.za/sport/soccer/old-story-about-the-league",
          title: "An old story about the league",
          publishedAt: "2026-11-01T08:00:00Z",
        },
        {
          url: "https://iol.co.za/sport/soccer/undated-story-about-the-league",
          title: "An undated story about the league",
          publishedAt: null,
        },
      ],
      now,
    );
    expect(rows.map((r) => r.source_domain)).toEqual(["iol.co.za", "kickoff.com"]);
    expect(rows[1]!.title).toBe("Sundowns win again at home");
  });
});
