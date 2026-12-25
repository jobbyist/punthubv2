import { describe, expect, it } from "vitest";

import { outboxEmail } from "./outbox";

describe("outbox email", () => {
  it("escapes admin text and keeps paragraphs", () => {
    const { html, text } = outboxEmail("Account update", "Hello <b>there</b>\n\nSecond paragraph");
    expect(html).not.toContain("<b>there</b>");
    expect(html).toContain("&lt;b&gt;there&lt;/b&gt;");
    expect(text).toContain("Second paragraph");
  });
});

describe("images between paragraphs", () => {
  it("renders a puntr.co.za image paragraph as an image and leaves it out of the text twin", () => {
    const r = outboxEmail("S", "First.\n\n![Live scores on Puntr](/newsroom/live.png)\n\nSecond.");
    expect(r.html).toContain(
      '<img src="https://puntr.co.za/newsroom/live.png" alt="Live scores on Puntr"',
    );
    expect(r.text).not.toContain("![");
    expect(r.text).toContain("Second.");
  });
  it("keeps a WebP image as plain text, because Outlook can't show it", () => {
    const r = outboxEmail("S", "![x](/newsroom/x.webp)");
    expect(r.html).not.toContain('<img src="https://puntr.co.za/newsroom/x.webp"');
  });
  it("keeps an off-site image as plain text", () => {
    const r = outboxEmail("S", "![x](https://evil.example/x.png)");
    expect(r.html).not.toContain('evil.example/x.png"');
    expect(r.html).toContain("![x]");
  });
});
