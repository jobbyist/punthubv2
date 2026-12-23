/** Graphics and the partner block for marketing email. Service and account emails never use these. */
const SITE = "https://puntr.co.za";

export const HEROES = {
  brand: { file: "hero-brand", alt: "Puntr. Predict what's next. Prove your worth." },
  matchday: { file: "hero-matchday", alt: "Matchday. Make your call before kick-off." },
  tools: { file: "hero-tools", alt: "The toolkit. Read the game, then make your call." },
  record: { file: "hero-record", alt: "Your record. Time-stamped, graded, on the record." },
} as const;
export type Hero = keyof typeof HEROES;

/** Picks the banner from the campaign link, so no new campaign field is needed. */
export function heroFor(url: string | undefined): Hero {
  if (!url) return "brand";
  if (/\/(match|predictions)\b|major_match/.test(url)) return "matchday";
  if (/\/(tools|punt-ai|slips)\b/.test(url)) return "tools";
  if (/\/(leaderboards|rewards|profile|u)\b/.test(url)) return "record";
  return "brand";
}

const esc = (v: string) =>
  v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function heroRow(hero: Hero): string {
  const h = HEROES[hero];
  return `<tr><td style="padding:0;"><img src="${SITE}/email/${h.file}.png" width="560" alt="${esc(h.alt)}" style="display:block;width:100%;max-width:560px;height:auto;border:0;" /></td></tr>`;
}

const STEPS = [
  ["1", "Pick", "Call a match before kick-off"],
  ["2", "Locked", "Your pick is time-stamped"],
  ["3", "Graded", "The result goes on your record"],
] as const;

export const STEPS_TEXT = STEPS.map(([n, t, d]) => `${n}. ${t}: ${d}`);

export function stepsStrip(): string {
  const cells = STEPS.map(
    ([n, t, d]) =>
      `<td width="33%" valign="top" class="dm-box" style="padding:12px 10px;border:1px solid #e5e7eb;background:#f8fafc;"><div style="display:inline-block;width:24px;line-height:24px;text-align:center;background:#16a34a;color:#ffffff;font-weight:700;font-size:13px;">${n}</div><div class="dm-h" style="margin-top:8px;font-size:14px;font-weight:700;color:#0d0d0d;">${t}</div><div class="dm-sub" style="margin-top:2px;font-size:12px;line-height:1.5;color:#4b5563;">${d}</div></td>`,
  ).join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 20px;table-layout:fixed;"><tr>${cells}</tr></table>`;
}

const COMMUNITY = [
  ["forum", "Sports discussions", "Talk football with the community in the forum."],
  [
    "duels",
    "Head-to-head duels",
    "Challenge another member on a match and let the result settle it.",
  ],
  [
    "tipster-support",
    "Tipster Support",
    "Win 10 in a row (5 with Puntr Pro) and verify your ID to unlock it, or back a proven tipster with PuntPoints. Points, not cash.",
  ],
] as const;

const communityUrl = (path: string) =>
  `${SITE}/${path}?utm_source=email&utm_medium=lifecycle&utm_campaign=community`;

export const COMMUNITY_TEXT = [
  "More from the community:",
  ...COMMUNITY.map(([path, t, d]) => `- ${t}: ${d} ${communityUrl(path)}`),
];

/** Community features, shown in every marketing email. */
export function communityBlock(): string {
  const rows = COMMUNITY.map(
    ([path, t, d]) =>
      `<tr><td class="dm-line" style="padding:10px 0;border-top:1px solid #e5e7eb;"><a class="dm-green" href="${communityUrl(path)}" style="font-size:14px;font-weight:700;color:#16a34a;text-decoration:none;">${t} &rarr;</a><div class="dm-sub" style="margin-top:2px;font-size:13px;line-height:1.5;color:#4b5563;">${d}</div></td></tr>`,
  ).join("");
  return `<div class="dm-h" style="margin:4px 0 6px;font-size:16px;font-weight:700;color:#0d0d0d;">More from the community</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px;">${rows}</table>`;
}

/** Partners whose written consent for Puntr marketing email is on file. None yet: add a slug only with that consent. */
export const EMAIL_CONSENT_SLUGS: readonly string[] = [];

export interface EmailPartner {
  slug: string;
  name: string;
  status: string;
  /** Partner-issued link and approved copy, used unaltered. */
  url: string;
  copy: string;
}

export interface EmailAdMember {
  is18: boolean;
  restricted: boolean;
  isPro: boolean;
}

/** The only way a partner reaches an email: live, consented in writing, and the member is eligible. */
export function partnerForEmail(
  partners: readonly EmailPartner[],
  member: EmailAdMember,
  consented: readonly string[] = EMAIL_CONSENT_SLUGS,
): EmailPartner | null {
  if (!member.is18 || member.restricted || member.isPro) return null;
  return partners.find((p) => p.status === "live" && consented.includes(p.slug)) ?? null;
}

export function partnerBlock(p: EmailPartner): string {
  return `<table role="presentation" class="dm-box" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px;border:1px solid #e5e7eb;"><tr><td style="padding:14px 16px;"><span style="display:inline-block;border:1px solid #6b7280;color:#6b7280;font-size:10px;font-weight:700;padding:1px 6px;">Ad</span><div class="dm-h" style="margin-top:8px;font-size:14px;font-weight:700;color:#0d0d0d;">${esc(p.name)}</div><div class="dm-sub" style="margin-top:4px;font-size:13px;line-height:1.6;color:#4b5563;">${esc(p.copy)}</div><div style="margin-top:10px;"><a class="dm-green" href="${esc(p.url)}" rel="sponsored" style="font-size:13px;font-weight:700;color:#16a34a;">Visit ${esc(p.name)}</a></div><div class="dm-sub" style="margin-top:8px;font-size:11px;color:#6b7280;">18+. T&amp;Cs apply. Gambling helpline: 0800 006 008.</div></td></tr></table>`;
}

export const partnerText = (p: EmailPartner) =>
  `Ad: ${p.name}. ${p.copy} ${p.url} (18+. T&Cs apply. Gambling helpline: 0800 006 008.)`;
