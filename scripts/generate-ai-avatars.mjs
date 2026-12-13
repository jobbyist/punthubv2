// Generates the 50 AI participant avatars (public/avatars/ai/puntr-synth-NN.svg): an illustrated football shirt in
// two colours with a squad number. No faces, crests or real people's likenesses. Run: node scripts/generate-ai-avatars.mjs
import { mkdirSync, writeFileSync } from "node:fs";

const backgrounds = [
  "#E8F5EE",
  "#F1F5F9",
  "#FEF3C7",
  "#E0F2FE",
  "#FCE7F3",
  "#EDE9FE",
  "#ECFCCB",
  "#FFE4E6",
  "#E2E8F0",
  "#FFEDD5",
];
const shirts = [
  ["#16A34A", "#FFFFFF"],
  ["#0D0D0D", "#FACC15"],
  ["#DC2626", "#FFFFFF"],
  ["#1D4ED8", "#FFFFFF"],
  ["#FACC15", "#0D0D0D"],
  ["#7C3AED", "#FFFFFF"],
  ["#0EA5E9", "#0D0D0D"],
  ["#F97316", "#0D0D0D"],
  ["#FFFFFF", "#16A34A"],
  ["#BE123C", "#FDE68A"],
  ["#065F46", "#FBBF24"],
  ["#1E3A8A", "#F87171"],
  ["#0D0D0D", "#FFFFFF"],
  ["#FFFFFF", "#DC2626"],
  ["#14B8A6", "#FFFFFF"],
  ["#A16207", "#FFFFFF"],
  ["#4B5563", "#FACC15"],
  ["#DB2777", "#FFFFFF"],
  ["#65A30D", "#0D0D0D"],
  ["#2563EB", "#FACC15"],
  ["#991B1B", "#FFFFFF"],
  ["#FFFFFF", "#1D4ED8"],
  ["#0F766E", "#FDE68A"],
  ["#F59E0B", "#1E3A8A"],
  ["#334155", "#38BDF8"],
];
const patterns = ["plain", "stripes", "hoops", "sash", "halves"];

function shirt(n) {
  const [main, trim] = shirts[(n * 7) % shirts.length];
  const bg = backgrounds[n % backgrounds.length];
  const pattern = patterns[n % patterns.length];
  const clip = `<clipPath id="s"><path d="M40 30 L52 24 Q64 32 76 24 L88 30 L104 44 L94 58 L86 52 L86 100 L42 100 L42 52 L34 58 L24 44 Z"/></clipPath>`;
  const deco = {
    plain: "",
    stripes: [50, 62, 74]
      .map((x) => `<rect x="${x}" y="20" width="6" height="84" fill="${trim}" opacity="0.85"/>`)
      .join(""),
    hoops: [48, 66, 84]
      .map((y) => `<rect x="20" y="${y}" width="90" height="7" fill="${trim}" opacity="0.85"/>`)
      .join(""),
    sash: `<path d="M34 34 L48 30 L96 96 L82 100 Z" fill="${trim}" opacity="0.85"/>`,
    halves: `<rect x="64" y="20" width="44" height="84" fill="${trim}" opacity="0.85"/>`,
  }[pattern];
  const numberColour = pattern === "halves" ? "#0D0D0D" : trim;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128" role="img" aria-label="Football shirt number ${n}">
<defs>${clip}</defs>
<rect width="128" height="128" fill="${bg}"/>
<g clip-path="url(#s)"><rect x="20" y="20" width="90" height="84" fill="${main}"/>${deco}</g>
<path d="M40 30 L52 24 Q64 32 76 24 L88 30 L104 44 L94 58 L86 52 L86 100 L42 100 L42 52 L34 58 L24 44 Z" fill="none" stroke="#0D0D0D" stroke-opacity="0.25" stroke-width="2"/>
<path d="M52 24 Q64 34 76 24" fill="none" stroke="${trim}" stroke-width="3"/>
<text x="64" y="80" text-anchor="middle" font-family="Montserrat, Arial, sans-serif" font-weight="800" font-size="26" fill="${numberColour}" stroke="${main}" stroke-width="4" paint-order="stroke" stroke-linejoin="round">${n}</text>
</svg>
`;
}

mkdirSync("public/avatars/ai", { recursive: true });
for (let n = 1; n <= 50; n += 1) {
  writeFileSync(`public/avatars/ai/puntr-synth-${String(n).padStart(2, "0")}.svg`, shirt(n));
}
