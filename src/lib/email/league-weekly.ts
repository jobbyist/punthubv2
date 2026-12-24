/**
 * The weekly Mini-League email: your place and how it moved, the table around you, and the next score to pick.
 * Approved as a design on 23 December 2026. Nothing sends it yet: the owner approves the finished email first.
 */
import { SITE } from "../launch";
import {
  DARK_CSS,
  emailImage,
  esc,
  logoFooter,
  logoHeader,
  RG_LINE,
  tracked,
} from "./founding-shared";

export interface LeagueWeekly {
  name: string;
  league: { id: string; name: string; week: number };
  /** The member's place at the end of each week, oldest first, at most four. */
  places: number[];
  points: number;
  /** Nobody in the league scored more this week. */
  best: boolean;
  /** An exact score called this week, e.g. "Villa 2-1". */
  exact: string | null;
  /** The rows around the member, in table order. */
  rows: { place: number; name: string; you: boolean; moved: number; total: number }[];
  /** Members the reader went past this week, nearest first. */
  passed: string[];
  next: { home: string; away: string; when: string; picked: boolean } | null;
  unsubscribeUrl: string;
}

const nth = (n: number) => {
  const tens = n % 100;
  const end = tens > 10 && tens < 14 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${end}`;
};
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

export function leagueWeeklyHeading(d: LeagueWeekly): string {
  const place = d.places.at(-1) ?? 0;
  const ahead = d.rows.find((r) => r.place === place - 1 && !r.you)?.name;
  if (place === 1) return "You're top of the league.";
  const target = ahead ? ` ${ahead} is next.` : "";
  const before = d.places.at(-2);
  if (d.passed[0]) return `You passed ${d.passed[0]}.${target}`;
  if (before && before > place) return `Up to ${nth(place)}.${target}`;
  return `You're ${nth(place)}.${target}`;
}

export function leagueWeeklyEmail(d: LeagueWeekly): {
  subject: string;
  html: string;
  text: string;
} {
  const heading = leagueWeeklyHeading(d);
  const url = tracked(`/leagues/${d.league.id}`, "league_weekly");
  const lead = [
    `Hi ${d.name}, you got ${plural(d.points, "point")} this week${d.best && d.points > 0 ? ", the most in your league" : ""}.`,
    d.exact ? `You called ${d.exact} on the nose.` : "",
  ]
    .filter(Boolean)
    .join(" ");
  const next = d.next
    ? `${d.next.home} v ${d.next.away} is next, ${d.next.when}. ${d.next.picked ? "Your score is in. You can change it until kick-off." : "You haven't picked a score yet."}`
    : "New matches are added every day.";
  const cta = d.next && !d.next.picked ? "Pick my score" : "Open my league";
  const moved = (n: number) => (n > 0 ? `Up ${n}` : n < 0 ? `Down ${-n}` : "Same");

  // Table cells, not SVG: Gmail and Outlook drop SVG. The bar grows as the place improves.
  const worst = Math.max(...d.places, 2);
  const steps = d.places
    .map((p, i) => {
      const now = i === d.places.length - 1;
      const height = 18 + Math.round(((worst - p) / Math.max(1, worst - 1)) * 62);
      return `<td valign="bottom" width="${Math.floor(100 / d.places.length)}%" style="padding:0 4px;">
        <div style="font-size:17px;font-weight:800;color:#ffffff;text-align:center;padding-bottom:6px;">${nth(p)}</div>
        <div style="height:${height}px;line-height:${height}px;border-radius:10px;background:${now ? "#4ade80" : "#39443c"};font-size:0;">&nbsp;</div>
        <div style="font-size:12px;color:#c9d3cb;text-align:center;padding-top:6px;">${now ? "Now" : `Week ${d.league.week - (d.places.length - 1 - i)}`}</div>
      </td>`;
    })
    .join("");
  const cell = "padding:13px 8px;font-size:16px;";
  const rows = d.rows
    .map((r) => {
      const c = r.you ? ' bgcolor="#c9f2d6"' : "";
      const ink = r.you ? "color:#06240f;" : "";
      return `<tr><td${c} class="${r.you ? "" : "dm-h"}" style="${cell}${ink}padding-left:14px;font-weight:800;border-radius:12px 0 0 12px;">${r.place}</td>
        <td${c} class="${r.you ? "" : "dm-h"}" style="${cell}${ink}font-weight:600;">${r.you ? "You" : esc(r.name)}</td>
        <td${c} class="${r.you ? "" : "dm-sub"}" style="${cell}${r.you ? ink : "color:#4b5563;"}font-size:14px;">${moved(r.moved)}</td>
        <td${c} align="right" class="${r.you ? "" : "dm-h"}" style="${cell}${ink}padding-right:14px;font-weight:800;border-radius:0 12px 12px 0;">${r.total}</td></tr>`;
    })
    .join("");
  const p = (t: string) =>
    `<p class="dm-p" style="margin:0 0 18px;font-size:17px;line-height:1.55;color:#33383f;">${esc(t)}</p>`;
  const reason = `You get this once a week because you're in ${d.league.name}.`;

  const html = `<!doctype html>
<html lang="en-ZA"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /><meta name="color-scheme" content="light dark" /><meta name="supported-color-schemes" content="light dark" /><style>${DARK_CSS}</style><title>${esc(heading)}</title></head>
<body class="dm-outer" style="margin:0;padding:24px 12px;background:#f1f5f1;font-family:Montserrat,Inter,Helvetica,Arial,sans-serif;color:#0d0d0d;">
  <span style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(lead)}</span>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center">
    <table role="presentation" class="dm-card" width="560" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;width:100%;background:#ffffff;border-radius:20px;overflow:hidden;">
      ${logoHeader()}
      <tr><td style="padding:16px 16px 0;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#0c100d" style="background:#0c100d;border-radius:24px;"><tr><td style="padding:30px 24px;">
          <div style="font-size:15px;color:#d5ddd7;">${esc(d.league.name)}, week ${d.league.week}</div>
          <h1 style="margin:12px 0 22px;font-size:34px;line-height:1.05;letter-spacing:-1px;font-weight:900;color:#ffffff;">${esc(heading)}</h1>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${steps}</tr></table>
        </td></tr></table>
      </td></tr>
      <tr><td style="padding:26px 28px 4px;">
        ${p(lead)}
        <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px;" aria-label="League table around you">${rows}</table>
        ${emailImage("![Puntr Mini-Leagues: play your mates, prove it](/newsroom/mini-leagues.png)") ?? ""}
        ${p(next)}
        <p style="margin:0 0 26px;"><a href="${esc(url)}" style="display:block;background:#00702f;color:#ffffff;text-decoration:none;text-align:center;font-weight:700;font-size:17px;padding:18px 22px;border-radius:18px;">${cta}</a></p>
      </td></tr>
      ${logoFooter(d.unsubscribeUrl, reason)}
    </table>
  </td></tr></table>
</body></html>`;

  const text = [
    `${d.league.name}, week ${d.league.week}`,
    heading,
    "",
    lead,
    "",
    ...d.rows.map((r) => `${r.place}. ${r.you ? "You" : r.name}: ${r.total} (${moved(r.moved)})`),
    "",
    next,
    `${cta}: ${url}`,
    "",
    reason,
    `Unsubscribe: ${d.unsubscribeUrl}`,
    `Privacy notice: ${SITE}/privacy`,
    RG_LINE,
  ].join("\n");
  return { subject: `${d.league.name}: ${heading}`, html, text };
}
