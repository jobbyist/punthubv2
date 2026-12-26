import { fitText, wrapLines } from "@/lib/share-card";

/**
 * Share pictures for Beat the market and Puntr v the market, drawn on the member's own device: nothing is uploaded.
 * All wording comes in through the spec, so this file holds no copy. Every picture says where the prices come from and
 * carries the 18+ line and the helpline.
 */
export type PictureShape = "square" | "story";
const SIZE = { square: [1080, 1080], story: [1080, 1920] } as const;

interface Frame {
  /** The feature's name in two parts, as on its logo. */
  logo: [lead: string, accent: string];
  title: string;
  sub: string;
  prices: string;
  legal: string;
}
export type PictureSpec = Frame &
  (
    | { kind: "bars"; points: number[]; labels: string[] }
    | { kind: "dots"; rows: { label: string; right: boolean[] }[] }
  );

const PITCH = "#0C100D";
const RAISED = "#161C18";
const QUIET = "#B4BFB6";
const HOLLOW = "#56625A";
const VOLT = "#4ADE80";
const WHITE = "#FFFFFF";
const PAD = 72;
const DISPLAY = '"Montserrat", ui-sans-serif, system-ui, sans-serif';
const BODY = '"Inter", ui-sans-serif, system-ui, sans-serif';

/** Dots per line and their size, so any number of matches fits the width without being cut off. */
export function dotGrid(
  count: number,
  shape: PictureShape,
): { columns: number; size: number; gap: number } {
  const width = SIZE[shape][0] - PAD * 2;
  const columns = Math.min(count, shape === "square" ? 20 : 10) || 1;
  const lines = Math.ceil(count / columns);
  const room = shape === "square" ? 34 : 62;
  const size = Math.min(room, lines > 3 ? Math.floor(room / (lines / 3)) : room);
  const gap = Math.min(size * 0.6, columns > 1 ? (width - columns * size) / (columns - 1) : 0);
  return { columns, size, gap };
}

function draw(
  ctx: CanvasRenderingContext2D,
  spec: PictureSpec,
  shape: PictureShape,
  wordmark: HTMLImageElement | null,
) {
  const [w, h] = SIZE[shape];
  const tall = shape === "story";
  const width = w - PAD * 2;
  const measure = (t: string) => ctx.measureText(t).width;
  const type = (weight: number, size: number, family = DISPLAY) => {
    ctx.font = `${weight} ${size}px ${family}`;
  };
  ctx.fillStyle = PITCH;
  ctx.fillRect(0, 0, w, h);
  ctx.textBaseline = "alphabetic";

  // The feature's name, then Puntr's.
  type(800, 40);
  ctx.fillStyle = WHITE;
  ctx.fillText(spec.logo[0], PAD, PAD + 42);
  const lead = measure(spec.logo[0]);
  ctx.fillStyle = VOLT;
  ctx.fillText(spec.logo[1], PAD + lead, PAD + 42);
  if (wordmark) ctx.drawImage(wordmark, w - PAD - 158, PAD, 158, 50);

  const titleSize = tall ? 96 : 78;
  type(900, titleSize);
  ctx.fillStyle = WHITE;
  const lines = wrapLines(measure, spec.title, width, 3);
  let y = PAD + (tall ? 250 : 180);
  for (const line of lines) {
    ctx.fillText(line, PAD, y);
    y += titleSize * 1.04;
  }
  type(500, 30, BODY);
  ctx.fillStyle = QUIET;
  ctx.fillText(fitText(measure, spec.sub, width), PAD, y - titleSize * 0.3);
  y += tall ? 50 : 14;

  const bottom = h - PAD - 60;
  if (spec.kind === "dots") {
    const { columns, size, gap } = dotGrid(spec.rows[0]?.right.length ?? 0, shape);
    const each = (bottom - y) / spec.rows.length;
    spec.rows.forEach((row, r) => {
      const top = y + each * r;
      type(600, 32, BODY);
      ctx.fillStyle = WHITE;
      ctx.fillText(row.label, PAD, top + 52);
      type(800, tall ? 74 : 60);
      ctx.textAlign = "right";
      ctx.fillText(String(row.right.filter(Boolean).length), w - PAD, top + 58);
      ctx.textAlign = "left";
      row.right.forEach((ok, i) => {
        const cx = PAD + size / 2 + (i % columns) * (size + gap);
        const cy =
          top + 82 + size / 2 + Math.floor(i / columns) * (size + Math.min(gap, size * 0.4));
        ctx.beginPath();
        ctx.arc(cx, cy, size / 2 - (ok ? 0 : 1.5), 0, Math.PI * 2);
        ctx.fillStyle = VOLT;
        ctx.strokeStyle = HOLLOW;
        ctx.lineWidth = 3;
        if (ok) ctx.fill();
        else ctx.stroke();
      });
    });
  } else {
    const top = y + 10;
    ctx.fillStyle = RAISED;
    ctx.beginPath();
    ctx.roundRect(PAD, top, width, bottom - top, 36);
    ctx.fill();
    const inner = width - 96;
    const n = spec.points.length;
    const gap = 16;
    const bar = Math.min(90, (inner - (n - 1) * gap) / n);
    const biggest = Math.max(1, ...spec.points.map(Math.abs));
    const above = Math.max(0, ...spec.points);
    const below = Math.max(0, ...spec.points.map((p) => -p));
    const room = bottom - top - 200;
    const unit = Math.min(room / Math.max(1, above + below), (tall ? 420 : 200) / biggest);
    const line = top + 100 + (room - (above + below) * unit) / 2 + above * unit;
    ctx.fillStyle = HOLLOW;
    ctx.fillRect(PAD + 48, line - 1, inner, 2);
    spec.points.forEach((p, i) => {
      const x = PAD + 48 + (inner - n * bar - (n - 1) * gap) / 2 + i * (bar + gap);
      const height = Math.max(Math.abs(p) * unit, 6);
      ctx.fillStyle = p > 0 ? VOLT : p < 0 ? "#6F7B72" : QUIET;
      ctx.beginPath();
      ctx.roundRect(x, p >= 0 ? line - height - 4 : line + 4, bar, height, 10);
      ctx.fill();
      type(600, 28, BODY);
      ctx.fillStyle = WHITE;
      ctx.textAlign = "center";
      ctx.fillText(
        spec.labels[i] ?? "",
        x + bar / 2,
        p >= 0 ? line - height - 18 : line + height + 38,
      );
      ctx.textAlign = "left";
    });
  }

  type(500, 24, BODY);
  ctx.fillStyle = QUIET;
  ctx.fillText(spec.prices, PAD, h - PAD);
  ctx.textAlign = "right";
  ctx.fillText(spec.legal, w - PAD, h - PAD);
  ctx.textAlign = "left";
}

const loadWordmark = () =>
  new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = "/brand/puntr-wordmark-dark.png";
  });

/** Renders one picture to a PNG. Browser only. */
export async function renderPicture(spec: PictureSpec, shape: PictureShape): Promise<Blob> {
  await Promise.all(
    [`900 80px ${DISPLAY}`, `800 40px ${DISPLAY}`, `500 28px ${BODY}`, `600 28px ${BODY}`].map(
      (f) => document.fonts.load(f).catch(() => []),
    ),
  );
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = SIZE[shape];
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas unavailable");
  draw(ctx, spec, shape, await loadWordmark());
  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("could not encode picture"))),
      "image/png",
    );
  });
}
