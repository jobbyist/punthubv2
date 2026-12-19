/**
 * Images between sections for AI-written Newsroom articles (owner, 19 Dec 2026: "Merge, add images too").
 *
 * The engine cannot draw a picture while it runs, so it chooses from a fixed set of section cards in
 * `public/newsroom/sections/auto`, drawn by `scripts/newsroom-assets/section_card.py` from `auto_specs.py`. Each card
 * names a competition and a kind of section (a result, the table, the numbers, ...) and carries no fact about a match
 * or a club, so it stays true in any article. One card goes under each `## ` heading, at most four per article, and no
 * card appears twice in one article. `parseArticleBody` renders them.
 */

export const AUTO_COMPETITIONS = ["psl", "epl", "ucl", "sa"] as const;
export type AutoCompetition = (typeof AUTO_COMPETITIONS)[number];

export const AUTO_THEMES = [
  "result",
  "table",
  "numbers",
  "tactics",
  "news",
  "next",
  "checked",
] as const;
export type AutoTheme = (typeof AUTO_THEMES)[number];

/** Alt text per card, as in auto_specs.py (the competition is added in front). */
const ALT: Record<AutoTheme, string> = {
  result: "reading a result: the score, the table and what comes next",
  table: "reading the table: points, goal difference and games played",
  numbers: "reading the numbers: form, goals and expected goals",
  tactics: "reading the game: shape, pressing and control",
  news: "reading team news: confirmed, reported and official line-ups",
  next: "what comes next: predict before kick-off, the result decides, your record is public",
  checked: "how this article was checked: sources, numbers, quotes and a second fact check",
};

const COMPETITION_NAME: Record<AutoCompetition, string> = {
  psl: "Betway Premiership",
  epl: "Premier League",
  ucl: "Champions League",
  sa: "South African football",
};

/** Heading words that point to each kind of section, strongest first. */
const THEME_WORDS: [AutoTheme, RegExp][] = [
  [
    "next",
    /\b(next|ahead|coming|upcoming|fixture|fixtures|watch|what it means|looking ahead|remaining)\b/i,
  ],
  [
    "news",
    /\b(injur\w*|squad|return\w*|sign\w*|transfer\w*|call-up|coach|manager|suspen\w*|selection|team news|line-?up|postpone\w*|venue|confirm\w*)\b/i,
  ],
  [
    "table",
    /\b(table|standings|top|summit|lead\w*|points|position|race|title|relegation|place)\b/i,
  ],
  [
    "tactics",
    /\b(tactic\w*|press\w*|shape|control|possession|system|block|build-?up|defen\w*|attack\w*|structure|transition\w*)\b/i,
  ],
  [
    "numbers",
    /\b(numbers?|stat\w*|data|xg|expected goals|form|record|goals|chances|scoring|efficien\w*|evidence)\b/i,
  ],
  [
    "result",
    /\b(result|won|win|beat|draw|drew|held|defeat|lost|score\w*|match|game|derby|half)\b/i,
  ],
];

/** The competition an article is about: the research beat when it names one, otherwise the text. */
export function competitionFor(beat: string, text: string): AutoCompetition {
  if (/English Premier League/i.test(beat)) return "epl";
  if (/UEFA Champions League/i.test(beat)) return "ucl";
  if (/Betway Premiership/i.test(beat)) return "psl";
  const count = (re: RegExp) => (text.match(re) ?? []).length;
  const scores: [AutoCompetition, number][] = [
    ["psl", count(/Betway Premiership|\bPSL\b|Premier Soccer League/gi)],
    ["epl", count(/(?<!Soccer )Premier League|\bEPL\b/gi)],
    ["ucl", count(/UEFA Champions League|(?<!CAF )Champions League/gi)],
    ["sa", count(/Bafana|CAF|SAFA|Nedbank Cup|Carling|South African football/gi)],
  ];
  scores.sort((a, b) => b[1] - a[1]);
  const [best, n] = scores[0]!;
  return n > 0 ? best : "sa";
}

export function autoImagePath(competition: AutoCompetition, theme: AutoTheme): string {
  return `/newsroom/sections/auto/${competition}-${theme}.png`;
}

export function themeForHeading(heading: string): AutoTheme | null {
  for (const [theme, re] of THEME_WORDS) if (re.test(heading)) return theme;
  return null;
}

/**
 * Puts one section card under each `## ` heading (at most `max`), choosing by the heading's words and never using a
 * card twice. `checked` (our fact checks) is used only when the independent review ran. A body that already has an
 * image is left as it is.
 */
export function withSectionImages(
  body: string,
  options: { competition: AutoCompetition; reviewed: boolean; max?: number },
): string {
  if (/^!\[[^\]]*\]\(/m.test(body)) return body;
  const max = options.max ?? 4;
  const fallback: AutoTheme[] = options.reviewed
    ? ["checked", "numbers", "result", "next", "table", "tactics", "news"]
    : ["numbers", "result", "next", "table", "tactics", "news"];
  const used = new Set<AutoTheme>();
  let placed = 0;
  const lines = body.split("\n");
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    out.push(line);
    const heading = /^##\s+(.+)$/.exec(line.trim());
    if (!heading || placed >= max) continue;
    let theme = themeForHeading(heading[1]!);
    if (!theme || used.has(theme) || (theme === "checked" && !options.reviewed)) {
      theme = fallback.find((t) => !used.has(t)) ?? null;
    }
    if (!theme) continue;
    used.add(theme);
    placed++;
    const alt = `${COMPETITION_NAME[options.competition]} section card, ${ALT[theme]}`;
    // A blank line on both sides, so the parser reads the image as a block of its own.
    out.push("", `![${alt}](${autoImagePath(options.competition, theme)})`, "");
    if ((lines[i + 1] ?? "").trim() === "") i++;
  }
  return out.join("\n");
}
