/**
 * Share cards: branded images a member sends on WhatsApp (Mini-League invite and weekly standings).
 *
 * Drawn on the member's own device with the canvas API, so nothing is uploaded and no personal data reaches a
 * third party. The card carries the league name, public usernames the league already shows its members, and the
 * invite link. It never carries email, phone number, odds, stakes or PuntPoints balances. Every card ends with
 * the 18+ line and the responsible-play helpline, and uses no profit language.
 *
 * All wording comes in through the spec (built by the caller from i18n keys), so this file holds no copy.
 */

import type { LeagueRow } from "@/lib/leagues-data";

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1350;

/** Brand tokens from `src/styles.css` (ink, primary green, white). No new colours. */
const INK = "#0D0D0D";
const GREEN = "#16A34A";
const WHITE = "#FFFFFF";
const MUTED = "rgba(255,255,255,0.68)";
const RULE = "rgba(255,255,255,0.16)";

const DISPLAY = '"Montserrat", ui-sans-serif, system-ui, sans-serif';
const BODY = '"Inter", ui-sans-serif, system-ui, sans-serif';

/** Words common to both cards. */
export interface CardChrome {
  /** Brand line, e.g. "Play your mates. Prove it." */
  tagline: string;
  /** "18+ only. T&Cs apply. Helpline 0800 006 008." */
  legal: string;
}

export interface InviteCardSpec extends CardChrome {
  kind: "invite";
  /** Small label above the name, e.g. "Join my Mini-League". */
  heading: string;
  leagueName: string;
  /** e.g. "5 of 30 in". Null while only the captain is in the league: no count is drawn. */
  slots: string | null;
  /** The link shown in the green block, without the scheme. */
  linkDisplay: string;
  /** e.g. "Free to join. Picks lock at kick-off." */
  cta: string;
}

export interface StandingsCardEntry {
  rank: number;
  username: string;
  /** e.g. "12 pts" */
  points: string;
  /** e.g. "75% accurate" */
  detail: string;
  isYou: boolean;
}

export interface StandingsCardSpec extends CardChrome {
  kind: "standings";
  leagueName: string;
  /** e.g. "Top predictors this week" */
  heading: string;
  /** e.g. "Week of 14 Dec" */
  period: string;
  top: StandingsCardEntry[];
  /** Shown when the member is ranked outside the top three, e.g. "You are #5 · 9 pts". */
  you: string | null;
  linkDisplay: string;
  /** Shown in place of the podium when nobody has ranked yet. */
  empty: string | null;
}

export type ShareCardSpec = InviteCardSpec | StandingsCardSpec;

/** Number of podium rows on the standings card. Kept small on purpose: fewer usernames leave the league. */
export const PODIUM_SIZE = 3;

/** Picks the podium (ranked members only, in order) and the viewer's own line. Pure, so it is testable. */
export function pickPodium(
  rows: readonly LeagueRow[],
  viewerId: string | null | undefined,
  format: {
    points: (n: number) => string;
    detail: (accuracy: number) => string;
  },
): { top: StandingsCardEntry[]; viewerRank: number | null; viewerPoints: number | null } {
  const ranked = rows.filter((r) => r.ranked);
  const top = ranked.slice(0, PODIUM_SIZE).map((r, i) => ({
    rank: i + 1,
    username: r.username,
    points: format.points(r.points),
    detail: format.detail(r.accuracy),
    isYou: viewerId != null && r.user_id === viewerId,
  }));
  const idx = viewerId == null ? -1 : ranked.findIndex((r) => r.user_id === viewerId);
  const me = idx >= 0 ? ranked[idx] : undefined;
  return {
    top,
    viewerRank: idx >= 0 && idx >= PODIUM_SIZE ? idx + 1 : null,
    viewerPoints: me && idx >= PODIUM_SIZE ? me.points : null,
  };
}

/** Link shown on a card, without the scheme: "puntr.co.za/l/ABCDEFG". */
export function linkForDisplay(url: string): string {
  return url.replace(/^https?:\/\//, "").replace(/[?#].*$/, "");
}

/** Safe file name for the saved image. */
export function shareCardFileName(kind: ShareCardSpec["kind"], leagueName: string): string {
  const slug = leagueName
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return `puntr-${kind === "invite" ? "invite" : "standings"}-${slug || "mini-league"}.png`;
}

type Measure = (text: string) => number;

/** Truncates with an ellipsis so the text fits `maxWidth`. */
export function fitText(measure: Measure, text: string, maxWidth: number): string {
  if (measure(text) <= maxWidth) return text;
  const chars = Array.from(text);
  let lo = 0;
  let hi = chars.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (measure(`${chars.slice(0, mid).join("").trimEnd()}…`) <= maxWidth) lo = mid;
    else hi = mid - 1;
  }
  return `${chars.slice(0, lo).join("").trimEnd()}…`;
}

/** Wraps on spaces into at most `maxLines` lines; the last line is truncated if the text still does not fit. */
export function wrapLines(
  measure: Measure,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (let i = 0; i < words.length; i++) {
    const word = words[i]!;
    const next = current ? `${current} ${word}` : word;
    if (measure(next) <= maxWidth || !current) {
      current = next;
      continue;
    }
    lines.push(current);
    current = word;
    if (lines.length === maxLines - 1) {
      current = words.slice(i).join(" ");
      break;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, maxLines).map((l) => fitText(measure, l, maxWidth));
}

const PAD = 72;

function font(weight: number, size: number, family: string): string {
  return `${weight} ${size}px ${family}`;
}

function drawChrome(ctx: CanvasRenderingContext2D, spec: ShareCardSpec, label: string) {
  // Background and the green edge.
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  ctx.fillStyle = GREEN;
  ctx.fillRect(0, 0, CARD_WIDTH, 16);

  // Wordmark: green square plus PUNTR. Square corners, per the brand.
  ctx.fillStyle = GREEN;
  ctx.fillRect(PAD, 76, 48, 48);
  ctx.fillStyle = WHITE;
  ctx.font = font(800, 34, DISPLAY);
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.fillText("P", PAD + 14, 112);
  ctx.font = font(800, 40, DISPLAY);
  ctx.fillText("PUNTR", PAD + 68, 114);

  ctx.textAlign = "right";
  ctx.fillStyle = GREEN;
  ctx.font = font(800, 26, DISPLAY);
  ctx.fillText(label.toUpperCase(), CARD_WIDTH - PAD, 110);
  ctx.textAlign = "left";

  // Footer: tagline and the 18+ line.
  ctx.fillStyle = RULE;
  ctx.fillRect(PAD, CARD_HEIGHT - 150, CARD_WIDTH - PAD * 2, 2);
  ctx.fillStyle = WHITE;
  ctx.font = font(800, 34, DISPLAY);
  ctx.fillText(spec.tagline, PAD, CARD_HEIGHT - 94);
  ctx.fillStyle = MUTED;
  ctx.font = font(500, 24, BODY);
  ctx.fillText(
    fitText((t) => ctx.measureText(t).width, spec.legal, CARD_WIDTH - PAD * 2),
    PAD,
    CARD_HEIGHT - 50,
  );
}

function drawInvite(ctx: CanvasRenderingContext2D, spec: InviteCardSpec) {
  const measure = (t: string) => ctx.measureText(t).width;
  const width = CARD_WIDTH - PAD * 2;

  ctx.fillStyle = MUTED;
  ctx.font = font(700, 34, DISPLAY);
  ctx.fillText(fitText(measure, spec.heading.toUpperCase(), width), PAD, 270);

  ctx.fillStyle = WHITE;
  ctx.font = font(800, 112, DISPLAY);
  const lines = wrapLines(measure, spec.leagueName, width, 3);
  lines.forEach((line, i) => ctx.fillText(line, PAD, 400 + i * 128));

  // Slots pill.
  if (spec.slots) {
    ctx.font = font(800, 38, DISPLAY);
    const pillW = ctx.measureText(spec.slots).width + 64;
    const pillY = 400 + Math.max(lines.length - 1, 0) * 128 + 70;
    ctx.fillStyle = GREEN;
    ctx.fillRect(PAD, pillY, pillW, 76);
    ctx.fillStyle = WHITE;
    ctx.fillText(spec.slots, PAD + 32, pillY + 52);
  }

  // Link block.
  const blockY = CARD_HEIGHT - 150 - 24 - 300;
  ctx.fillStyle = GREEN;
  ctx.fillRect(PAD, blockY, width, 300);
  ctx.fillStyle = WHITE;
  ctx.font = font(500, 30, BODY);
  ctx.fillText(fitText(measure, spec.cta, width - 80), PAD + 40, blockY + 84);
  let size = 64;
  ctx.font = font(800, size, DISPLAY);
  while (size > 30 && measure(spec.linkDisplay) > width - 80) {
    size -= 2;
    ctx.font = font(800, size, DISPLAY);
  }
  ctx.fillText(spec.linkDisplay, PAD + 40, blockY + 200);
}

function drawStandings(ctx: CanvasRenderingContext2D, spec: StandingsCardSpec) {
  const measure = (t: string) => ctx.measureText(t).width;
  const width = CARD_WIDTH - PAD * 2;

  ctx.fillStyle = WHITE;
  ctx.font = font(800, 76, DISPLAY);
  const nameLines = wrapLines(measure, spec.leagueName, width, 2);
  nameLines.forEach((line, i) => ctx.fillText(line, PAD, 250 + i * 88));

  const headY = 250 + (nameLines.length - 1) * 88 + 70;
  ctx.fillStyle = GREEN;
  ctx.font = font(800, 34, DISPLAY);
  ctx.fillText(fitText(measure, spec.heading.toUpperCase(), width), PAD, headY);
  ctx.fillStyle = MUTED;
  ctx.font = font(500, 28, BODY);
  ctx.fillText(fitText(measure, spec.period, width), PAD, headY + 44);

  let y = headY + 100;
  if (spec.top.length === 0) {
    ctx.fillStyle = MUTED;
    ctx.font = font(600, 36, BODY);
    const lines = wrapLines(measure, spec.empty ?? "", width, 3);
    lines.forEach((line, i) => ctx.fillText(line, PAD, y + 60 + i * 52));
  }
  for (const entry of spec.top) {
    const rowH = 170;
    ctx.fillStyle = entry.isYou ? GREEN : "rgba(255,255,255,0.07)";
    ctx.fillRect(PAD, y, width, rowH - 16);
    ctx.fillStyle = WHITE;
    ctx.font = font(800, 84, DISPLAY);
    ctx.textAlign = "left";
    ctx.fillText(String(entry.rank), PAD + 36, y + 106);

    const pointsFont = font(800, 52, DISPLAY);
    ctx.font = pointsFont;
    const pointsW = measure(entry.points);
    ctx.textAlign = "right";
    ctx.fillText(entry.points, PAD + width - 36, y + 78);
    ctx.textAlign = "left";

    ctx.font = font(800, 44, DISPLAY);
    ctx.fillText(
      fitText(measure, `@${entry.username}`, width - 150 - pointsW - 60),
      PAD + 150,
      y + 78,
    );
    ctx.fillStyle = entry.isYou ? WHITE : MUTED;
    ctx.font = font(500, 28, BODY);
    ctx.fillText(fitText(measure, entry.detail, width - 190), PAD + 150, y + 124);
    y += rowH;
  }

  if (spec.you) {
    ctx.fillStyle = GREEN;
    ctx.fillRect(PAD, y + 8, width, 96);
    ctx.fillStyle = WHITE;
    ctx.font = font(800, 40, DISPLAY);
    ctx.fillText(fitText(measure, spec.you, width - 72), PAD + 36, y + 70);
  }

  ctx.fillStyle = WHITE;
  ctx.font = font(800, 34, DISPLAY);
  ctx.fillText(fitText(measure, spec.linkDisplay, width), PAD, CARD_HEIGHT - 150 - 36);
}

/** Draws a card onto a 1080 x 1350 canvas context. */
export function drawShareCard(ctx: CanvasRenderingContext2D, spec: ShareCardSpec, label: string) {
  drawChrome(ctx, spec, label);
  if (spec.kind === "invite") drawInvite(ctx, spec);
  else drawStandings(ctx, spec);
}

/** Renders the card to a PNG on this device. Browser only. */
export async function renderShareCard(spec: ShareCardSpec, label: string): Promise<Blob> {
  if (typeof document === "undefined") throw new Error("share cards render in the browser");
  try {
    await Promise.all([
      document.fonts.load(font(800, 40, DISPLAY)),
      document.fonts.load(font(500, 28, BODY)),
      document.fonts.load(font(600, 28, BODY)),
    ]);
  } catch {
    /* fall back to system fonts; the card still renders */
  }
  const canvas = document.createElement("canvas");
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas unavailable");
  drawShareCard(ctx, spec, label);
  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("could not encode card"))),
      "image/png",
    );
  });
}

/**
 * Hands a finished picture to the phone's share sheet, or saves it where the browser can't share files (most desktops).
 * Null when the member closed the sheet.
 */
export async function sendPicture(
  blob: Blob,
  fileName: string,
  text: string,
): Promise<"native" | "download" | null> {
  const file = new File([blob], fileName, { type: "image/png" });
  if (typeof navigator !== "undefined" && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text });
      return "native";
    } catch (e) {
      // Closing the share sheet is not an error.
      if (e instanceof DOMException && e.name === "AbortError") return null;
      throw e;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return "download";
}
