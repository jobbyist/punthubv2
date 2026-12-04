/** Which fixtures get a campaign draft, and the words in it. Pure, so it is unit-tested. Nothing here sends. */

export interface MatchFixture {
  id: string;
  sport: string;
  competition: string;
  home: string;
  away: string;
  kickoff_at: string;
  status: string;
}

/** Pairs worth an email on their own. Names match as the start of the fixture's team name. */
const RIVALRIES: [string, string][] = [
  ["kaizer chiefs", "orlando pirates"],
  ["kaizer chiefs", "mamelodi sundowns"],
  ["orlando pirates", "mamelodi sundowns"],
  ["real madrid", "barcelona"],
  ["real madrid", "atletico madrid"],
  ["inter", "milan"],
  ["inter", "juventus"],
  ["ac milan", "juventus"],
  ["bayern", "borussia dortmund"],
  ["paris", "marseille"],
];

/** Any two of these meeting is a major match. */
const BIG_CLUBS = [
  "arsenal",
  "chelsea",
  "liverpool",
  "manchester city",
  "manchester united",
  "tottenham",
  "real madrid",
  "barcelona",
  "bayern",
  "paris",
];

const norm = (v: string) => v.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

/** "Inter" must not match "Inter Miami", and women's or youth sides are not the same fixture. */
function isTeam(name: string, key: string): boolean {
  const n = norm(name);
  if (/\b(women|ladies|u\d{2}|reserves|miami)\b/.test(n)) return false;
  if (key === "inter") return n === "inter" || n === "inter milan";
  if (key === "milan") return n === "milan" || n === "ac milan";
  return n === key || n.startsWith(`${key} `);
}

export function isMajorMatch(f: Pick<MatchFixture, "sport" | "home" | "away">): boolean {
  if (f.sport !== "soccer") return false;
  const either = (a: string, b: string) =>
    (isTeam(f.home, a) && isTeam(f.away, b)) || (isTeam(f.home, b) && isTeam(f.away, a));
  if (RIVALRIES.some(([a, b]) => either(a, b))) return true;
  const big = (t: string) => BIG_CLUBS.some((c) => isTeam(t, c));
  return big(f.home) && big(f.away);
}

export function kickoffText(iso: string): string {
  const parts = new Intl.DateTimeFormat("en-ZA", {
    timeZone: "Africa/Johannesburg",
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("weekday")} ${Number(get("day"))} ${get("month")} at ${get("hour")}:${get("minute")} SAST`;
}

/** A marketing draft for one fixture. It waits in Admin > Emails until an admin sends it. */
export function matchDraft(f: MatchFixture) {
  const match = `${f.home} v ${f.away}`;
  return {
    name: `Match: ${match}`.slice(0, 80),
    kind: "marketing" as const,
    audience: "all" as const,
    provider: "brevo" as const,
    status: "draft" as const,
    subject: `${match}: what's your call?`.slice(0, 140),
    heading: "Predict what's next. Prove your worth.",
    content: [
      `${match}, ${f.competition}. Kick-off is ${kickoffText(f.kickoff_at)}.`,
      "Make your free pick on Puntr before kick-off. It is time-stamped, graded after the final whistle and added to your public record.",
      "Then compare your read with the community. Past results never predict future ones.",
    ].join("\n\n"),
    cta_label: "Make your pick",
    cta_url: `https://puntr.co.za/match/${f.id}?utm_source=email&utm_medium=lifecycle&utm_campaign=major_match`,
    match_fixture_id: f.id,
    send_by: f.kickoff_at,
  };
}
