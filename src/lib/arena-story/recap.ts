/** The picture a member shares after an episode: score, who sat out and how they called it. Drawn on their device. */
import { resultOf, type StoryRun } from "./engine";
import type { MatchCall } from "./pack";

export interface RecapWords {
  brand: string;
  /** "Tunnel Vision, episode 1" */
  episode: string;
  /** "I left out Player 6. Who would you drop?" */
  leftOut: string;
  kinds: Record<MatchCall["kind"], string>;
  link: string;
  legal: string;
}

/** How many of each kind of call this run made. */
export function callsMade(run: StoryRun): Record<MatchCall["kind"], number> {
  const made = { brave: 0, steady: 0, trust: 0 };
  for (const p of resultOf(run, run.choices)?.played ?? []) made[p.call.kind]++;
  return made;
}

export async function drawRecap(run: StoryRun, words: RecapWords): Promise<Blob> {
  const W = 1080;
  const H = 1350;
  const display = (weight: number, size: number) =>
    `${weight} ${size}px "Montserrat", ui-sans-serif, system-ui, sans-serif`;
  const body = (weight: number, size: number) =>
    `${weight} ${size}px "Inter", ui-sans-serif, system-ui, sans-serif`;
  await Promise.all(
    [display(900, 60), display(800, 40), body(600, 28)].map((f) =>
      document.fonts.load(f).catch(() => []),
    ),
  );
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas unavailable");
  const state = resultOf(run, run.choices);
  ctx.fillStyle = "#0A100C";
  ctx.fillRect(0, 0, W, H);
  // The tunnel, from the far light outwards.
  ctx.lineCap = "round";
  for (let i = 0; i < 5; i++) {
    const w = 1000 - i * 190;
    ctx.globalAlpha = 0.18 + i * 0.15;
    ctx.strokeStyle = i === 4 ? "#FFD54A" : "#4ADE80";
    ctx.lineWidth = 18 - i * 2;
    ctx.beginPath();
    ctx.moveTo((W - w) / 2, 1010 - i * 40);
    ctx.lineTo((W - w) / 2, 170 + i * 60 + w / 2);
    ctx.arc(W / 2, 170 + i * 60 + w / 2, w / 2, Math.PI, 0);
    ctx.lineTo((W + w) / 2, 1010 - i * 40);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#fff";
  ctx.font = display(800, 40);
  ctx.fillText(words.brand, 64, 104);
  ctx.textAlign = "center";
  ctx.font = display(900, 300);
  ctx.fillText(`${state?.us ?? 0} – ${state?.them ?? 0}`, W / 2, 700);
  ctx.fillStyle = "#FFD54A";
  ctx.font = display(800, 44);
  ctx.fillText(words.episode, W / 2, 790);
  // Who sat out.
  const fit = (text: string, size: number, font: (s: number) => string, max: number) => {
    do ctx.font = font(size);
    while (ctx.measureText(text).width > max && (size -= 2) > 20);
  };
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.roundRect(64, 850, W - 128, 120, 36);
  ctx.fill();
  ctx.fillStyle = "#0C100D";
  fit(words.leftOut, 42, (s) => body(700, s), W - 200);
  ctx.fillText(words.leftOut, W / 2, 925);
  const made = callsMade(run);
  const colors = { brave: "#4ADE80", steady: "#fff", trust: "#FFD54A" } as const;
  (["brave", "steady", "trust"] as const).forEach((k, i) => {
    const w = (W - 128 - 48) / 3;
    const x = 64 + i * (w + 24);
    ctx.fillStyle = "#1A271F";
    ctx.beginPath();
    ctx.roundRect(x, 1000, w, 150, 36);
    ctx.fill();
    ctx.fillStyle = colors[k];
    ctx.font = display(900, 64);
    ctx.fillText(String(made[k]), x + w / 2, 1070);
    ctx.font = body(600, 30);
    ctx.fillText(words.kinds[k], x + w / 2, 1120);
  });
  ctx.fillStyle = "#fff";
  ctx.font = body(700, 32);
  ctx.fillText(words.link, W / 2, 1228);
  ctx.fillStyle = "#C4CEC6";
  ctx.font = body(500, 26);
  ctx.fillText(words.legal, W / 2, 1284);
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("recap failed"))), "image/png"),
  );
}
