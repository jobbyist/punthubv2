/**
 * The comic book of a finished full episode. It is drawn on the member's own device from the episode's own pictures
 * and words, with their score and their five in it, then saved as a PDF. Nothing is uploaded.
 */
import { fill, findScene, matches, resultOf, type StoryRun } from "./engine";
import type { ComicPanel, StorySet } from "./pack";

export const PAGE_W = 794;
export const PAGE_H = 1123;
const INK = "#0C100D";
const PAPER = "#F4F1E4";
const GOLD = "#FFD54A";
const DISPLAY = '"Montserrat", ui-sans-serif, system-ui, sans-serif';
const BODY = '"Inter", ui-sans-serif, system-ui, sans-serif';
const font = (weight: number, size: number, family = BODY) => `${weight} ${size}px ${family}`;

/** The official Puntr logo goes on every page of every comic: on the cover's dark top, and on the paper below the panels. */
export const COMIC_LOGO = {
  cover: "/brand/puntr-wordmark-dark.png",
  page: "/brand/puntr-wordmark.png",
};
type Logos = Record<keyof typeof COMIC_LOGO, HTMLImageElement>;

export interface ComicWords {
  /** "Fantasy Arena" */
  brand: string;
  /** "Season title, episode 1" */
  footer: string;
  /** "18+ | Play responsibly | 0800 006 008" */
  legal: string;
  invented: string;
}

type Ctx = CanvasRenderingContext2D;

/** Breaks words into lines no wider than `width`. */
export function wrap(measure: (s: string) => number, text: string, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && measure(next) > width) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

function box(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawSet(
  ctx: Ctx,
  set: StorySet | undefined,
  bg: string | undefined,
  w: number,
  h: number,
) {
  ctx.fillStyle = bg ?? (set === "pitch" ? "#1C6B3A" : set === "away" ? "#121A24" : "#0F2417");
  ctx.fillRect(0, 0, w, h);
  if (set === "tunnel") {
    ctx.lineCap = "round";
    for (let i = 0; i < 5; i++) {
      const aw = w * (0.92 - i * 0.18);
      const x = (w - aw) / 2;
      const top = h * (0.08 + i * 0.1);
      ctx.globalAlpha = 0.25 + i * 0.17;
      ctx.strokeStyle = i === 4 ? GOLD : "#4ADE80";
      ctx.lineWidth = 11 - i;
      ctx.beginPath();
      ctx.moveTo(x, h);
      ctx.lineTo(x, top + aw / 2);
      ctx.arc(w / 2, top + aw / 2, aw / 2, Math.PI, 0);
      ctx.lineTo(x + aw, h);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else if (set === "dressing" || set === "away") {
    const n = Math.max(3, Math.round(w / 90));
    const cell = w / n;
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = set === "away" ? "#1C2733" : "#1B3A27";
      box(ctx, i * cell + 5, 14, cell - 10, h * 0.76, 10);
      ctx.fill();
      ctx.fillStyle = set === "away" ? "#33424F" : "#315742";
      ctx.fillRect(i * cell + cell * 0.32, 36, cell * 0.36, 4);
      ctx.fillRect(i * cell + cell * 0.32, 46, cell * 0.36, 4);
    }
    ctx.fillStyle = set === "away" ? "#2A333E" : "#5A3F26";
    ctx.fillRect(0, h * 0.82, w, 14);
  } else if (set === "pitch") {
    ctx.fillStyle = "#1F7540";
    for (let y = 0; y < h; y += 96) ctx.fillRect(0, y, w, 48);
    ctx.strokeStyle = "#7FC296";
    ctx.lineWidth = 3;
    ctx.strokeRect(w * 0.18, -10, w * 0.64, h * 0.42);
    ctx.beginPath();
    ctx.arc(w / 2, h * 0.42, w * 0.11, 0, Math.PI);
    ctx.stroke();
  }
}

function drawCaption(ctx: Ctx, text: string, at: "top" | "bottom", w: number, h: number) {
  ctx.font = font(700, 21);
  const lines = wrap((s) => ctx.measureText(s).width, text, w - 72);
  if (!lines.length) return;
  const bw = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 30;
  const bh = lines.length * 27 + 18;
  const y = at === "top" ? 18 : h - bh - 18;
  ctx.fillStyle = GOLD;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  box(ctx, 18, y, bw, bh, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK;
  lines.forEach((l, i) => ctx.fillText(l, 33, y + 30 + i * 27));
}

function drawBubble(ctx: Ctx, b: NonNullable<ComicPanel["bubble"]>, text: string) {
  ctx.font = font(700, 23);
  const lines = wrap((s) => ctx.measureText(s).width, text, b.w - 44);
  if (!lines.length) return;
  const h = lines.length * 30 + 28;
  ctx.fillStyle = "#fff";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  box(ctx, b.x, b.y, b.w, h, 30);
  ctx.fill();
  ctx.stroke();
  // The tail: drawn over the border so the bubble reads as one shape.
  const tx = b.x + b.w * 0.3;
  ctx.beginPath();
  ctx.moveTo(tx, b.y + h - 3);
  ctx.lineTo(tx - 12, b.y + h + 24);
  ctx.lineTo(tx + 28, b.y + h - 3);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(tx, b.y + h);
  ctx.lineTo(tx - 12, b.y + h + 24);
  ctx.lineTo(tx + 28, b.y + h);
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.textAlign = "center";
  lines.forEach((l, i) => ctx.fillText(l, b.x + b.w / 2, b.y + 40 + i * 30));
  ctx.textAlign = "left";
}

function drawShout(ctx: Ctx, s: NonNullable<ComicPanel["shout"]>) {
  ctx.save();
  ctx.translate(s.x, s.y + s.size * 0.8);
  ctx.rotate((((s.tilt ?? -6) * Math.PI) / 180) as number);
  ctx.font = font(900, s.size, DISPLAY);
  ctx.lineJoin = "round";
  ctx.lineWidth = s.size * 0.14;
  ctx.strokeStyle = INK;
  ctx.strokeText(s.text, 0, 0);
  ctx.fillStyle = s.color;
  ctx.fillText(s.text, 0, 0);
  ctx.restore();
}

function drawOwn(ctx: Ctx, own: NonNullable<ComicPanel["own"]>, run: StoryRun, score: string) {
  if (own.kind === "score") {
    ctx.fillStyle = GOLD;
    ctx.font = font(700, 23);
    ctx.fillText(own.title, own.x, own.y + 22);
    ctx.fillStyle = "#fff";
    ctx.font = font(900, 116, DISPLAY);
    ctx.fillText(score, own.x - 4, own.y + 134);
    return;
  }
  const sheet = findScene(run.pack, "sheet")?.[1];
  const five = (sheet?.players ?? []).filter((p) => p !== run.choices.out);
  ctx.save();
  ctx.translate(own.x, own.y);
  ctx.rotate((-5 * Math.PI) / 180);
  ctx.fillStyle = PAPER;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  box(ctx, 0, 0, 270, 76 + five.length * 38, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = font(900, 25, DISPLAY);
  ctx.fillText(own.title, 22, 44);
  ctx.font = font(600, 20);
  five.forEach((p, i) => {
    const y = 86 + i * 38;
    ctx.fillStyle = "#B9B39B";
    ctx.fillRect(22, y - 26, 226, 2);
    ctx.fillStyle = INK;
    ctx.fillText(run.pack.cast[p]?.name ?? "", 22, y);
    ctx.textAlign = "right";
    ctx.fillText(String(run.pack.cast[p]?.number ?? ""), 248, y);
    ctx.textAlign = "left";
  });
  ctx.restore();
}

/** Draws the logo at a height and answers where it ends. */
function drawLogo(ctx: Ctx, img: HTMLImageElement, x: number, y: number, h: number) {
  const w = (h * img.naturalWidth) / img.naturalHeight;
  ctx.drawImage(img, x, y, w, h);
  return x + w;
}

const put = (
  ctx: Ctx,
  images: Map<string, HTMLImageElement>,
  art: { key: string; x: number; y: number; w: number }[],
) => {
  for (const a of art) {
    const img = images.get(a.key);
    if (img) ctx.drawImage(img, a.x, a.y, a.w, (a.w * img.naturalHeight) / img.naturalWidth);
  }
};

function drawCover(
  ctx: Ctx,
  run: StoryRun,
  images: Map<string, HTMLImageElement>,
  logos: Logos,
  words: ComicWords,
) {
  const { cover } = run.pack.comic!;
  drawSet(ctx, "tunnel", "#0B2A18", PAGE_W, PAGE_H);
  put(ctx, images, cover.art);
  ctx.fillStyle = "#fff";
  ctx.font = font(800, 25, DISPLAY);
  ctx.fillText(words.brand, drawLogo(ctx, logos.cover, 44, 26, 62) + 22, 66);
  ctx.fillStyle = GOLD;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  box(ctx, PAGE_W - 110, 34, 66, 48, 14);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = font(900, 24, DISPLAY);
  ctx.textAlign = "center";
  ctx.fillText(String(run.number), PAGE_W - 77, 67);
  ctx.textAlign = "left";
  ctx.lineJoin = "round";
  cover.title.forEach((word, i) => {
    let size = 158;
    do ctx.font = font(900, size, DISPLAY);
    while (ctx.measureText(word).width > PAGE_W - 88 && (size -= 4) > 40);
    ctx.lineWidth = 18;
    ctx.strokeStyle = INK;
    ctx.strokeText(word, 40, 226 + i * 136);
    ctx.fillStyle = i ? GOLD : "#fff";
    ctx.fillText(word, 40, 226 + i * 136);
  });
  ctx.fillStyle = INK;
  ctx.fillRect(0, PAGE_H - 208, PAGE_W, 208);
  ctx.fillStyle = "#fff";
  ctx.font = font(900, 58, DISPLAY);
  ctx.fillText(run.title, 44, PAGE_H - 132);
  ctx.fillStyle = "#D5DDD7";
  ctx.font = font(600, 23);
  ctx.fillText(cover.line, 44, PAGE_H - 88);
  ctx.fillStyle = "#C4CEC6";
  ctx.font = font(500, 15);
  ctx.fillText(`${words.invented} ${words.legal}`, 44, PAGE_H - 48);
}

/** The score the pictures and their descriptions both use: played again from the choices, or else as it was saved. */
function finalScore(run: StoryRun) {
  const state = resultOf(run, run.choices);
  const score = {
    us: state?.us ?? run.result?.us ?? 0,
    them: state?.them ?? run.result?.them ?? 0,
  };
  return { score, result: score.us > score.them ? ("win" as const) : ("loss" as const) };
}

function drawPage(
  ctx: Ctx,
  n: number,
  run: StoryRun,
  images: Map<string, HTMLImageElement>,
  logos: Logos,
  words: ComicWords,
) {
  const { score, result } = finalScore(run);
  const say = (text: string) => fill(text, run.pack, run.choices, score);
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);
  for (const p of run.pack.comic!.pages[n - 1] ?? []) {
    if (!matches(p.when, run.choices, result)) continue;
    ctx.save();
    ctx.translate(p.x, p.y);
    box(ctx, 0, 0, p.w, p.h, 14);
    ctx.save();
    ctx.clip();
    drawSet(ctx, p.set, p.bg, p.w, p.h);
    put(ctx, images, p.art ?? []);
    if (p.own) drawOwn(ctx, p.own, run, `${score.us} – ${score.them}`);
    if (p.shout) drawShout(ctx, p.shout);
    if (p.caption) drawCaption(ctx, say(p.caption.text), p.caption.at, p.w, p.h);
    if (p.bubble) drawBubble(ctx, p.bubble, say(p.bubble.text));
    ctx.restore();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    box(ctx, 0, 0, p.w, p.h, 14);
    ctx.stroke();
    ctx.restore();
  }
  // Panels end at 1075, so the logo has this strip to itself and never covers a face or a bubble.
  const after = drawLogo(ctx, logos.page, 40, PAGE_H - 43, 36) + 18;
  ctx.fillStyle = INK;
  ctx.font = font(600, 14);
  ctx.fillText(words.footer, after, PAGE_H - 27);
  ctx.font = font(500, 13);
  ctx.fillText(words.legal, after, PAGE_H - 10);
  ctx.font = font(600, 14);
  ctx.textAlign = "right";
  ctx.fillText(String(n + 1), PAGE_W - 40, PAGE_H - 26);
  ctx.textAlign = "left";
}

/** What a page says, for screen readers: the pages themselves are pictures. */
export function pageText(run: StoryRun, n: number): string {
  if (n === 0) return `${run.title}. ${run.pack.comic!.cover.line}`;
  const { score, result } = finalScore(run);
  return (run.pack.comic!.pages[n - 1] ?? [])
    .filter((p) => matches(p.when, run.choices, result))
    .flatMap((p) => [p.caption?.text, p.bubble?.text, p.shout?.text, p.own?.title])
    .filter((s): s is string => Boolean(s))
    .map((s) => fill(s, run.pack, run.choices, score))
    .join(" ");
}

const load = (src: string, readBack: boolean) =>
  new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    // Pages that are saved are read back off the canvas, so their pictures need the storage's cross-origin headers.
    if (readBack) img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });

/** Draws every page at twice the page size, sharp enough to print at A5. Browser only. */
export async function drawPages(
  run: StoryRun,
  urls: Record<string, string>,
  words: ComicWords,
  readBack = true,
): Promise<HTMLCanvasElement[]> {
  const comic = run.pack.comic;
  if (!comic) return [];
  const keys = new Set([
    ...comic.cover.art.map((a) => a.key),
    ...comic.pages.flat().flatMap((p) => (p.art ?? []).map((a) => a.key)),
  ]);
  const images = new Map<string, HTMLImageElement>();
  const logo = async (src: string) => {
    const img = await load(src, readBack);
    if (!img) throw new Error("logo failed");
    return img;
  };
  const [cover, page] = await Promise.all([
    logo(COMIC_LOGO.cover),
    logo(COMIC_LOGO.page),
    ...[...keys].map(async (key) => {
      const img = urls[key] ? await load(urls[key], readBack) : null;
      if (img) images.set(key, img);
    }),
    ...[font(900, 58, DISPLAY), font(800, 25, DISPLAY), font(600, 14), font(700, 23)].map((f) =>
      document.fonts.load(f).catch(() => []),
    ),
  ] as const);
  const logos = { cover, page };
  const pages: HTMLCanvasElement[] = [];
  for (let n = 0; n <= comic.pages.length; n++) {
    const canvas = document.createElement("canvas");
    canvas.width = PAGE_W * 2;
    canvas.height = PAGE_H * 2;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas unavailable");
    ctx.scale(2, 2);
    if (n === 0) drawCover(ctx, run, images, logos, words);
    else drawPage(ctx, n, run, images, logos, words);
    pages.push(canvas);
  }
  return pages;
}

/** The pages as pictures, for the reader and the PDF. */
export async function drawComic(
  run: StoryRun,
  urls: Record<string, string>,
  words: ComicWords,
): Promise<Blob[]> {
  const pages = await drawPages(run, urls, words);
  return Promise.all(
    pages.map(
      (page) =>
        new Promise<Blob>((resolve, reject) =>
          page.toBlob(
            (b) => (b ? resolve(b) : reject(new Error("page failed"))),
            "image/jpeg",
            0.9,
          ),
        ),
    ),
  );
}

/** The pages as an A4 PDF. The PDF library loads only when somebody saves one. */
export async function comicPdf(pages: Blob[], title: string): Promise<Blob> {
  const { PDFDocument } = await import("pdf-lib");
  const pdf = await PDFDocument.create();
  pdf.setTitle(title);
  pdf.setCreator("Puntr Fantasy Arena");
  for (const page of pages) {
    const img = await pdf.embedJpg(await page.arrayBuffer());
    pdf.addPage([595.28, 841.89]).drawImage(img, { x: 0, y: 0, width: 595.28, height: 841.89 });
  }
  return new Blob([(await pdf.save()) as Uint8Array<ArrayBuffer>], { type: "application/pdf" });
}
