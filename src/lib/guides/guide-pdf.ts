/**
 * Lays out an internal guide as a branded PDF. The words live in the private `internal_guides` table, never in this
 * public repository; this file only knows how to draw them. The text is a small Markdown subset:
 * `## section` (new page), `### heading`, `- bullet`, `| cell | cell |` rows (the first is the header),
 * `> note`, `!> warning`, and `**bold**`.
 */
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFFont, type PDFImage, type PDFPage, type RGB } from "pdf-lib";

export type GuideBlock =
  | { kind: "h2" | "h3" | "p" | "li" | "note" | "warn"; text: string }
  | { kind: "table"; rows: string[][] };

export function parseGuide(body: string): GuideBlock[] {
  const out: GuideBlock[] = [];
  for (const raw of body.replace(/\r/g, "").split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("|")) {
      const cells = line
        .replace(/^\||\|$/g, "")
        .split("|")
        .map((c) => c.trim());
      if (cells.every((c) => /^:?-+:?$/.test(c))) continue;
      const last = out.at(-1);
      if (last?.kind === "table") last.rows.push(cells);
      else out.push({ kind: "table", rows: [cells] });
      continue;
    }
    const m = /^(###|##|-|!>|>)\s+(.*)$/.exec(line);
    const kind = m
      ? ({ "##": "h2", "###": "h3", "-": "li", ">": "note", "!>": "warn" } as const)[m[1]!]!
      : "p";
    out.push({ kind, text: m ? m[2]! : line });
  }
  return out;
}

export type Guide = {
  title: string;
  summary: string;
  version: string;
  date: string;
  body: string;
};
export type GuideAssets = {
  display: ArrayBuffer | Uint8Array;
  regular: ArrayBuffer | Uint8Array;
  bold: ArrayBuffer | Uint8Array;
  logo: ArrayBuffer | Uint8Array;
};

const W = 595.28;
const H = 841.89;
const X = 48;
const BODY = W - X * 2;
const BOTTOM = 60;
const hex = (v: string) =>
  rgb(...([0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16) / 255) as [number, number, number]));
const INK = hex("0D0D0D");
const MUTED = hex("4D5561");
const LINE = hex("CFD6D0");

type Run = { text: string; bold: boolean };

/** Splits on **bold** and wraps to a width, keeping each word's weight. */
export function wrapRuns(
  text: string,
  width: number,
  size: number,
  measure: (t: string, bold: boolean, size: number) => number,
): Run[][] {
  const words: Run[] = text
    .split("**")
    .flatMap((part, i) =>
      part.split(/(?<=\s)|(?=\s)/).map((t) => ({ text: t.replace(/\s/g, " "), bold: i % 2 === 1 })),
    )
    .filter((w) => w.text);
  const lines: Run[][] = [[]];
  let used = 0;
  for (const w of words) {
    const wide = measure(w.text, w.bold, size);
    if (used + wide > width && w.text !== " " && lines.at(-1)!.length) {
      lines.push([]);
      used = 0;
    }
    if (w.text === " " && !lines.at(-1)!.length) continue;
    lines.at(-1)!.push(w);
    used += wide;
  }
  return lines.filter((l) => l.length);
}

/** A rounded rectangle as an SVG path, drawn from its top left corner. */
const box = (w: number, h: number, r: number) =>
  `M${r},0H${w - r}Q${w},0 ${w},${r}V${h - r}Q${w},${h} ${w - r},${h}H${r}Q0,${h} 0,${h - r}V${r}Q0,0 ${r},0Z`;

export async function renderGuidePdf(guide: Guide, assets: GuideAssets): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const display = await doc.embedFont(assets.display, { subset: true });
  const regular = await doc.embedFont(assets.regular, { subset: true });
  const strong = await doc.embedFont(assets.bold, { subset: true });
  const logo: PDFImage = await doc.embedPng(assets.logo);
  doc.setTitle(`${guide.title}, version ${guide.version}`);
  doc.setAuthor("Puntr");
  doc.setLanguage("en-ZA");
  const font = (b: boolean) => (b ? strong : regular);
  const measure = (t: string, b: boolean, s: number) => font(b).widthOfTextAtSize(t, s);

  // Cover
  const cover = doc.addPage([W, H]);
  cover.drawRectangle({ x: 0, y: 0, width: W, height: H, color: hex("0C100D") });
  const logoH = 26;
  cover.drawImage(logo, {
    x: X,
    y: H - 96,
    height: logoH,
    width: (logo.width / logo.height) * logoH,
  });
  const titleLines = wrapRuns(guide.title, BODY, 54, (t, _b, s) => display.widthOfTextAtSize(t, s));
  let cy = 300 + titleLines.length * 56;
  for (const l of titleLines) {
    cover.drawText(l.map((r) => r.text).join(""), {
      x: X,
      y: cy,
      size: 54,
      font: display,
      color: rgb(1, 1, 1),
    });
    cy -= 56;
  }
  cy -= 4;
  for (const l of wrapRuns(guide.summary, 380, 14, measure)) {
    drawRuns(cover, l, X, cy, 14, hex("C9D3CB"));
    cy -= 21;
  }
  for (const [i, t] of [
    `Version ${guide.version}`,
    guide.date,
    "Internal and confidential",
  ].entries())
    cover.drawText(t, { x: X, y: 104 - i * 18, size: 12, font: regular, color: hex("C9D3CB") });

  // Pages
  let page!: PDFPage;
  let y = 0;
  let n = 1;
  const newPage = () => {
    page = doc.addPage([W, H]);
    n += 1;
    y = H - 64;
    const foot = `${guide.title} ${guide.version}. Internal and confidential.`;
    page.drawText(foot, { x: X, y: 30, size: 9, font: regular, color: MUTED });
    const num = String(n);
    page.drawText(num, {
      x: W - X - regular.widthOfTextAtSize(num, 9),
      y: 30,
      size: 9,
      font: regular,
      color: MUTED,
    });
  };
  const room = (h: number) => {
    if (y - h < BOTTOM) newPage();
  };
  function drawRuns(p: PDFPage, runs: Run[], x: number, at: number, size: number, color: RGB) {
    let cx = x;
    for (const r of runs) {
      p.drawText(r.text, { x: cx, y: at, size, font: font(r.bold), color });
      cx += measure(r.text, r.bold, size);
    }
  }
  const heading = (text: string, size: number, f: PDFFont) => {
    for (const l of wrapRuns(text, BODY, size, (t, _b, s) => f.widthOfTextAtSize(t, s))) {
      y -= size;
      page.drawText(l.map((r) => r.text).join(""), { x: X, y, size, font: f, color: INK });
      y -= size * 0.18;
    }
  };

  newPage();
  let fresh = true;
  for (const b of parseGuide(guide.body)) {
    if (b.kind === "h2") {
      // A section starts a page unless there is plenty of this one left.
      if (!fresh && y < H * 0.42) newPage();
      else if (!fresh) y -= 26;
      heading(b.text, 22, display);
      y -= 8;
    } else if (b.kind === "h3") {
      room(64);
      y -= 12;
      heading(b.text, 13, display);
      y -= 3;
    } else if (b.kind === "table") {
      const cols = Math.max(...b.rows.map((r) => r.length));
      // Columns share the width by how much they hold, with a floor so short ones stay readable.
      const weight = Array.from({ length: cols }, (_, c) =>
        Math.min(46, Math.max(9, ...b.rows.map((r) => (r[c] ?? "").length))),
      );
      const sum = weight.reduce((p, q) => p + q, 0);
      const widths = weight.map((w) => (w / sum) * BODY);
      y -= 4;
      b.rows.forEach((row, i) => {
        const cells = row.map((c, k) =>
          wrapRuns(i === 0 ? `**${c}**` : c, widths[k]! - 10, 10, measure),
        );
        const h = Math.max(1, ...cells.map((c) => c.length)) * 14 + 11;
        room(h);
        cells.forEach((lines, k) => {
          const x = X + widths.slice(0, k).reduce((p, q) => p + q, 0);
          lines.forEach((l, j) => drawRuns(page, l, x, y - 15 - j * 14, 10, INK));
        });
        y -= h;
        page.drawLine({
          start: { x: X, y },
          end: { x: X + BODY, y },
          thickness: i === 0 ? 1.4 : 0.5,
          color: i === 0 ? INK : LINE,
        });
      });
      y -= 10;
    } else if (b.kind === "note" || b.kind === "warn") {
      const lines = wrapRuns(b.text, BODY - 36, 11, measure);
      const h = lines.length * 16.5 + 26;
      room(h + 8);
      y -= 4;
      page.drawSvgPath(box(BODY, h, 14), {
        x: X,
        y,
        color: hex(b.kind === "warn" ? "FFE08A" : "D9F2E1"),
      });
      lines.forEach((l, j) => drawRuns(page, l, X + 18, y - 24 - j * 16.5, 11, INK));
      y -= h + 10;
    } else {
      const indent = b.kind === "li" ? 14 : 0;
      wrapRuns(b.text, BODY - indent, 11, measure).forEach((l, j) => {
        room(17);
        y -= 15.5;
        if (indent && j === 0)
          page.drawCircle({ x: X + 4, y: y + 3.6, size: 1.8, color: hex("00702F") });
        drawRuns(page, l, X + indent, y, 11, INK);
      });
      y -= b.kind === "li" ? 4 : 8;
    }
    fresh = false;
  }
  return doc.save();
}
