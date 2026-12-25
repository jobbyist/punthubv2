import type { RefObject } from "react";
import { formatDate, formatUnits, pct } from "@/lib/format";
import type { ProfileStatsData } from "@/components/profile/profile-stats";

export interface ProfileSnapshotData {
  username: string;
  avatarDataUrl: string | null;
  foundingNumber: number | null;
  createdAt: string | null;
  isPro: boolean;
  isAi: boolean;
  followers: number;
  following: number;
  stats: ProfileStatsData;
}

function currentStreak(form: string) {
  const values = form.toUpperCase().replace(/[^WLV]/g, "");
  if (!values) return null;
  let count = 0;
  for (const value of values) {
    if (value !== values[0]) break;
    count += 1;
  }
  return { count, result: values[0] };
}

export function ProfileSnapshotCard({
  data,
  svgRef,
}: {
  data: ProfileSnapshotData;
  svgRef: RefObject<SVGSVGElement | null>;
}) {
  const form = (data.stats.form_last_10 ?? "")
    .toUpperCase()
    .replace(/[^WLV]/g, "")
    .slice(0, 10)
    .split("");
  const wins = form.filter((value) => value === "W").length;
  const losses = form.filter((value) => value === "L").length;
  const voids = form.filter((value) => value === "V").length;
  const streak = currentStreak(data.stats.form_last_10 ?? "");
  const metrics = [
    { icon: "↘", value: String(data.stats.picks), label: "TOTAL PICKS", color: "#f7faf8" },
    { icon: "◎", value: String(data.stats.settled), label: "SETTLED", color: "#f7faf8" },
    {
      icon: "🔥",
      value: data.stats.win_rate === null ? "—" : pct(data.stats.win_rate, 0),
      label: "WIN RATE",
      color: "#35d68b",
    },
    {
      icon: "↗",
      value: formatUnits(data.stats.units),
      label: "UNITS",
      color: data.stats.units >= 0 ? "#35d68b" : "#ff6268",
    },
    {
      icon: "ϟ",
      value: data.stats.roi === null ? "—" : pct(data.stats.roi, 1),
      label: "ROI",
      color: data.stats.roi !== null && data.stats.roi >= 0 ? "#35d68b" : "#ff6268",
    },
    {
      icon: "🏆",
      value: streak ? `${streak.count} ${streak.result}` : "—",
      label: "CURRENT FORM",
      color: streak?.result === "W" ? "#35d68b" : streak?.result === "L" ? "#ff6268" : "#f7faf8",
    },
  ];
  const joined = data.createdAt ? formatDate(data.createdAt).replace(/^\w+ /, "") : "—";
  const member = data.foundingNumber ? `Founding #${data.foundingNumber}` : "Member";
  const initials = data.username.slice(0, 1).toUpperCase();

  return (
    <svg
      ref={svgRef}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 1200 1500"
      width="1200"
      height="1500"
      role="img"
      aria-label={`Puntr verified record snapshot for ${data.username}`}
      className="block h-auto w-full"
    >
      <defs>
        <linearGradient id="record-bg" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#080d0b" />
          <stop offset=".5" stopColor="#062317" />
          <stop offset="1" stopColor="#070b09" />
        </linearGradient>
        <linearGradient id="record-panel" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#172d22" />
          <stop offset="1" stopColor="#0c1711" />
        </linearGradient>
        <radialGradient id="record-glow">
          <stop stopColor="#0b9c59" stopOpacity=".28" />
          <stop offset="1" stopColor="#0b9c59" stopOpacity="0" />
        </radialGradient>
        <pattern id="record-grid" width="48" height="48" patternUnits="userSpaceOnUse">
          <path d="M48 0H0V48" fill="none" stroke="#a6d4bb" strokeOpacity=".08" />
        </pattern>
        <clipPath id="record-avatar" clipPathUnits="userSpaceOnUse">
          <circle r="72" />
        </clipPath>
      </defs>
      <rect width="1200" height="1500" rx="56" fill="url(#record-bg)" />
      <rect width="1200" height="1500" rx="56" fill="url(#record-grid)" />
      <ellipse cx="880" cy="280" rx="430" ry="350" fill="url(#record-glow)" />
      <ellipse cx="190" cy="1200" rx="380" ry="300" fill="url(#record-glow)" opacity=".6" />
      <rect
        x="2"
        y="2"
        width="1196"
        height="1496"
        rx="54"
        fill="none"
        stroke="#1d6444"
        strokeWidth="4"
      />
      <text
        x="74"
        y="132"
        fill="#f7f8f7"
        fontSize="68"
        fontWeight="900"
        fontStyle="italic"
        letterSpacing="-4"
        fontFamily="Montserrat,Arial,sans-serif"
      >
        puntr<tspan fill="#20c979">.</tspan>
      </text>
      <rect
        x="820"
        y="78"
        width="300"
        height="56"
        rx="28"
        fill="#063f28"
        stroke="#138a51"
        strokeWidth="2"
      />
      <circle cx="856" cy="106" r="7" fill="#2ed889" />
      <text
        x="876"
        y="116"
        fill="#48d991"
        fontSize="23"
        fontWeight="800"
        letterSpacing="1"
        fontFamily="Arial,sans-serif"
      >
        VERIFIED RECORD
      </text>

      <rect
        x="74"
        y="196"
        width="1052"
        height="242"
        rx="44"
        fill="#142e23"
        stroke="#2c5140"
        strokeWidth="2"
      />
      <g transform="translate(194 317)">
        <circle r="88" fill="#0bbf6b" opacity=".12" />
        <circle r="82" fill="#0d8e52" stroke="#28cf83" strokeWidth="5" />
        <circle r="74" fill="#1c2e25" />
        {data.avatarDataUrl ? (
          <image
            href={data.avatarDataUrl}
            x="-72"
            y="-72"
            width="144"
            height="144"
            preserveAspectRatio="xMidYMid slice"
            clipPath="url(#record-avatar)"
          />
        ) : (
          <text
            x="0"
            y="25"
            textAnchor="middle"
            fill="#e8fff1"
            fontSize="76"
            fontWeight="800"
            fontFamily="Arial,sans-serif"
          >
            {initials}
          </text>
        )}
        <circle cx="58" cy="58" r="23" fill="#07130d" stroke="#4ad994" strokeWidth="3" />
        <text x="58" y="67" textAnchor="middle" fontSize="25">
          ⚽
        </text>
      </g>
      <text
        x="330"
        y="282"
        fill="#f7faf8"
        fontSize="43"
        fontWeight="800"
        fontFamily="Montserrat,Arial,sans-serif"
      >
        {data.username.slice(0, 24)}
      </text>
      <text x="330" y="340" fill="#a9b8b0" fontSize="25" fontFamily="Arial,sans-serif">
        {member}
      </text>
      {data.isPro && (
        <>
          <rect x="452" y="311" width="86" height="38" rx="12" fill="#0e9c5c" />
          <text x="495" y="337" textAnchor="middle" fill="#eafff3" fontSize="20" fontWeight="800">
            PRO
          </text>
        </>
      )}
      {data.isAi && (
        <>
          <rect x={data.isPro ? 552 : 452} y="311" width="72" height="38" rx="12" fill="#244b6b" />
          <text
            x={data.isPro ? 588 : 488}
            y="337"
            textAnchor="middle"
            fill="#eaf5ff"
            fontSize="18"
            fontWeight="800"
          >
            AI
          </text>
        </>
      )}
      <text
        x={data.isPro || data.isAi ? 570 : 470}
        y="340"
        fill="#a9b8b0"
        fontSize="24"
        fontFamily="Arial,sans-serif"
      >
        • Joined {joined}
      </text>
      <text x="330" y="388" fill="#d4e1d9" fontSize="24" fontFamily="Arial,sans-serif">
        <tspan fill="#f6faf7" fontWeight="700">
          {data.followers}
        </tspan>{" "}
        followers •{" "}
        <tspan fill="#f6faf7" fontWeight="700">
          {data.following}
        </tspan>{" "}
        following
      </text>

      {metrics.map((metric, index) => {
        const x = 74 + (index % 3) * 350;
        const y = 488 + Math.floor(index / 3) * 255;
        return (
          <g key={metric.label}>
            <rect
              x={x}
              y={y}
              width="324"
              height="228"
              rx="32"
              fill="url(#record-panel)"
              stroke="#2a4a3a"
              strokeWidth="2"
            />
            <rect
              x={x + 30}
              y={y + 30}
              width="56"
              height="56"
              rx="16"
              fill="#261d1d"
              stroke="#65403d"
              strokeWidth="2"
            />
            <text x={x + 58} y={y + 69} textAnchor="middle" fontSize="29" fill="#f4d2c8">
              {metric.icon}
            </text>
            <text
              x={x + 30}
              y={y + 151}
              fill={metric.color}
              fontSize={metric.value.length > 8 ? 39 : 48}
              fontWeight="800"
              fontFamily="Montserrat,Arial,sans-serif"
            >
              {metric.value}
            </text>
            <text
              x={x + 30}
              y={y + 190}
              fill="#a7b7ae"
              fontSize="20"
              fontWeight="700"
              letterSpacing="1.2"
              fontFamily="Arial,sans-serif"
            >
              {metric.label}
            </text>
          </g>
        );
      })}

      <rect
        x="74"
        y="1018"
        width="1052"
        height="300"
        rx="38"
        fill="#0d1b14"
        stroke="#294c39"
        strokeWidth="2"
      />
      <text
        x="114"
        y="1087"
        fill="#f5faf6"
        fontSize="28"
        fontWeight="800"
        fontFamily="Montserrat,Arial,sans-serif"
      >
        Recent Form
      </text>
      <text x="300" y="1087" fill="#9eb0a6" fontSize="22" fontFamily="Arial,sans-serif">
        (Last 10 Picks)
      </text>
      <rect x="858" y="1054" width="226" height="46" rx="18" fill="#073c26" stroke="#155d3b" />
      <text
        x="971"
        y="1085"
        textAnchor="middle"
        fill="#43d68b"
        fontSize="20"
        fontWeight="700"
        fontFamily="Arial,sans-serif"
      >
        {streak ? `🔥 ${streak.count} ${streak.result} Streak` : "No streak yet"}
      </text>
      {Array.from({ length: 10 }, (_, index) => {
        const result = form[index];
        const x = 158 + index * 99;
        const fill =
          result === "W"
            ? "#0caa5c"
            : result === "L"
              ? "#a72d36"
              : result === "V"
                ? "#46534c"
                : "#26342c";
        return (
          <g key={index}>
            <circle
              cx={x}
              cy="1170"
              r="39"
              fill={fill}
              stroke={result === "W" ? "#3be091" : "#60766a"}
              strokeWidth="3"
            />
            <text
              x={x}
              y="1183"
              textAnchor="middle"
              fill="#f7fff9"
              fontSize="32"
              fontWeight="800"
              fontFamily="Arial,sans-serif"
            >
              {result ?? "—"}
            </text>
          </g>
        );
      })}
      <path d="M114 1237H1086" stroke="#294338" strokeWidth="2" />
      <text x="114" y="1275" fill="#aebdb5" fontSize="20" fontFamily="Arial,sans-serif">
        <tspan fill="#f5faf6" fontWeight="700">
          {wins}
        </tspan>{" "}
        Won •{" "}
        <tspan fill="#f5faf6" fontWeight="700">
          {losses}
        </tspan>{" "}
        Lost •{" "}
        <tspan fill="#f5faf6" fontWeight="700">
          {voids}
        </tspan>{" "}
        Void
      </text>
      <text
        x="1086"
        y="1275"
        textAnchor="end"
        fill="#9aa9a1"
        fontSize="18"
        fontFamily="Arial,sans-serif"
      >
        Timestamped before kickoff
      </text>
      <path d="M74 1365H1126" stroke="#294338" strokeWidth="1.5" />
      <text
        x="78"
        y="1420"
        fill="#4bd58d"
        fontSize="24"
        fontWeight="700"
        fontFamily="Arial,sans-serif"
      >
        ↗ puntr.co.za/u/{data.username}
      </text>
      <text
        x="1124"
        y="1420"
        textAnchor="end"
        fill="#9aa9a1"
        fontSize="18"
        fontFamily="Arial,sans-serif"
      >
        18+ | Predict Smarter. Prove It. | 0800 006 008
      </text>
    </svg>
  );
}

export async function snapshotSvgToPng(svg: SVGSVGElement): Promise<Blob> {
  await document.fonts.ready;
  const objectUrl = URL.createObjectURL(
    new Blob([new XMLSerializer().serializeToString(svg)], { type: "image/svg+xml;charset=utf-8" }),
  );
  try {
    const image = new Image();
    image.src = objectUrl;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 1500;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas is unavailable");
    context.drawImage(image, 0, 0, 1200, 1500);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error("PNG export failed"))),
        "image/png",
      ),
    );
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
