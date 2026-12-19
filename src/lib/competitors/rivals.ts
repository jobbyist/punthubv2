/**
 * Competitor research for Admin > Comparisons. Every fact about a rival comes from its public pages
 * (or press coverage of them) on the `checked` date, with the source links listed. Nothing here was
 * read from behind a sign-in. Facts that couldn't be confirmed for the current season say so.
 * Puntr facts follow `public/` copy, the Pricing page and `src/lib/plan-catalog.ts`.
 */

export type RivalType = "predictor" | "bookmaker" | "fantasy" | "tipster" | "stats-ai";

export const RIVAL_TYPE_LABEL: Record<RivalType, string> = {
  predictor: "Free predictor game",
  bookmaker: "Bookmaker-run predictor",
  fantasy: "Fantasy",
  tipster: "Tipster community",
  "stats-ai": "Stats / AI tips",
};

export interface Source {
  label: string;
  url: string;
}

export interface Rival {
  rank: number;
  name: string;
  type: RivalType;
  /** Why a South African sports fan would weigh it against Puntr. */
  relevance: string;
  features: string;
  pricing: string;
  sports: string;
  prizes: string;
  recentChanges: string;
  /** What it does that Puntr doesn't do today. */
  doesThatPuntrDoesnt: string;
  checked: string;
  sources: Source[];
}

export const RESEARCH_CHECKED = "2026-12-19";

export const RIVALS: Rival[] = [
  {
    rank: 1,
    name: "Superbru",
    type: "predictor",
    relevance:
      "The best-known free sports predictor in South Africa (here since 2006), with friends-and-office pools for football and rugby.",
    features:
      "Score predictor, season fantasy, daily fantasy, private pools (up to 10 per tournament), public leaderboards, iOS and Android apps, weekly match previews.",
    pricing:
      "Free to play. A Premium section exists, but no price is published on its public pages.",
    sports:
      "12 sports, over 80 games a year: football (Premier League, Champions League and more), rugby union, cricket, rugby league, golf, tennis, motorsport and others.",
    prizes:
      "Prize pools on some games. Hollywoodbets sponsored Premier League predictor cash in earlier seasons (R1,000 a week, R250,000 for 28 points in a round); not confirmed for 2026/27.",
    recentChanges:
      "Dec 2026: weekly Premier League and Champions League previews, unlimited free fantasy rugby transfers for the PREM and URC restart. Reports over 2.9 million users.",
    doesThatPuntrDoesnt:
      "Rugby, cricket and 10 other sports, native apps, fantasy games, exact-score scoring, up to 10 pools per tournament, sponsored cash prizes.",
    checked: RESEARCH_CHECKED,
    sources: [
      { label: "Superbru home", url: "https://www.superbru.com" },
      {
        label: "Premier League predictor",
        url: "https://www.superbru.com/premierleague_predictor/",
      },
      { label: "Superbru news", url: "https://www.superbru.com/news" },
      {
        label: "eNCA: Hollywoodbets x Superbru (Jan 2024)",
        url: "https://enca.com/promotions/hollywoodbets-teams-superbru",
      },
    ],
  },
  {
    rank: 2,
    name: "Hollywoodbets Soccer Punters Challenge",
    type: "bookmaker",
    relevance:
      "One of South Africa's best-known bookmakers runs a free pick-the-winner game with private groups and personal stats, very close to Puntr's loop.",
    features:
      "Pick the winner and winning margin, odds-weighted points, leaderboards, My Stats (past picks and win %), private groups with friends.",
    pricing:
      "Free for verified Hollywoodbets account holders. A R5 or R50 bet behind the picks is needed for the jackpots.",
    sports: "Football: daily weekday matches and a weekend Premier League challenge.",
    prizes:
      "Daily R25,000 shared by the top 50 (R1 million jackpot for 8/8); weekend R50,000 shared (R5 million jackpot for 10/10 with margins).",
    recentChanges:
      "Described in June 2026 coverage, after a Champions League Round of 16 promotion.",
    doesThatPuntrDoesnt:
      "Cash prizes and jackpots, odds-weighted scoring on winning margin, a direct link to a betting account.",
    checked: RESEARCH_CHECKED,
    sources: [
      {
        label:
          "Bet and Win, staging copy (only indexed version): Soccer Punters Challenge (Jun 2026)",
        url: "https://betandwinstg.wpengine.com/?p=12778",
      },
    ],
  },
  {
    rank: 3,
    name: "Betway Selects Challenge",
    type: "bookmaker",
    relevance:
      "Betway sponsors the Betway Premiership and runs a weekly free predictor for account holders.",
    features:
      "Opt-in weekly challenge: predict 1X2 and correct score on selected fixtures, weekly leaderboard.",
    pricing:
      "Free to opt in with a Betway account; no entry fee or minimum stake named in coverage.",
    sports: "Football (selected fixtures each week).",
    prizes: "R5,000 cash to the weekly leaderboard winner.",
    recentChanges: "Covered in January 2026 (AFCON fixtures).",
    doesThatPuntrDoesnt: "Weekly cash prize; correct-score scoring.",
    checked: RESEARCH_CHECKED,
    sources: [
      {
        label: "Goal ZA: Betway weekly prediction challenge (Jan 2026)",
        url: "https://www.goal.com/en-za/betting/betway-weekly-prediction-challenge-for-nigeria-vs-morocco/blt0a0bc99fc86475bc",
      },
    ],
  },
  {
    rank: 4,
    name: "Fantasy Premier League",
    type: "fantasy",
    relevance:
      "Huge with South African EPL fans; office and WhatsApp mini-leagues compete for the same weekly attention as Puntr's Mini-Leagues.",
    features: "Season-long squad game, classic and head-to-head mini-leagues, chips, cup, apps.",
    pricing: "Free.",
    sports: "Premier League only.",
    prizes:
      "2026/27: trips, hospitality and merchandise for the overall winner, runner-up and Cup; kit bundles for manager of the week and month.",
    recentChanges:
      "2026/27 prize structure covers overall, Cup, Rookie League, monthly and weekly prizes.",
    doesThatPuntrDoesnt: "Player-based fantasy; season-long team ownership; official league brand.",
    checked: RESEARCH_CHECKED,
    sources: [
      { label: "FPL prizes", url: "https://fantasy.premierleague.com/prizes" },
      {
        label: "OneFPL: 2026/27 prizes",
        url: "https://onefpl.com/blog/fpl-weekly-monthly-prizes-2026-27",
      },
    ],
  },
  {
    rank: 5,
    name: "Easybet Pick Ten",
    type: "bookmaker",
    relevance:
      "Weekly ten-match predictor from a South African bookmaker, aimed at the same casual football fan.",
    features: "Predict ten selected matches each week before the first kick-off.",
    pricing: "Free entry, but a deposit of at least R20 on game day is needed. FICA-verified, 18+.",
    sports: "Football.",
    prizes: "R1,000 for 7 correct, R2,000 for 8, R100,000 for 10 (shared).",
    recentChanges: "Covered in October 2025; still promoted weekly.",
    doesThatPuntrDoesnt: "Cash prizes for partial scores.",
    checked: RESEARCH_CHECKED,
    sources: [
      {
        label: "Goal ZA: Easybet Pick Ten (Oct 2025)",
        url: "https://www.goal.com/en-za/betting/easybet-pick-ten-cash-bonus-for-barcelona-vs-psg/bltcece358057729a6b",
      },
    ],
  },
  {
    rank: 6,
    name: "10bet Daily 8 and Top 6",
    type: "bookmaker",
    relevance:
      "Daily football quiz and twice-weekly correct-score game for 10bet South Africa customers.",
    features:
      "Daily 8: eight football questions a day. Top 6: six correct scores, midweek and weekend.",
    pricing: "Free entry after one successful real-money sports bet.",
    sports: "Football.",
    prizes: "Up to R175,000; smaller cash and free-bet prizes for 4/8, 2/6 to 5/6.",
    recentChanges: "Last detailed coverage January to March 2024; current terms not confirmed.",
    doesThatPuntrDoesnt: "Daily quiz format; cash and free-bet prizes.",
    checked: RESEARCH_CHECKED,
    sources: [
      {
        label: "Bet and Win, staging copy (only indexed version): 10bet predictor games (2024)",
        url: "https://betandwinstg.wpengine.com/?p=5222",
      },
    ],
  },
  {
    rank: 7,
    name: "Efirbet Soccer Zonke",
    type: "predictor",
    relevance: "Free weekly 1X2 game marketed to South Africans with no bookmaker account needed.",
    features: "Ten matches from leagues worldwide, predict 1X2, submit before the first kick-off.",
    pricing: "Free; no deposit or bookmaker account.",
    sports: "Football.",
    prizes:
      "R5,000 guaranteed each week (shared for 10/10, or five random R1,000 prizes). Paid via Wise.",
    recentChanges: "Launched in press coverage on 1 December 2025.",
    doesThatPuntrDoesnt: "A guaranteed weekly cash pot with no betting account.",
    checked: RESEARCH_CHECKED,
    sources: [
      {
        label: "IOL: Efirbet Soccer Zonke (Dec 2025)",
        url: "https://iol.co.za/news/efirbet-soccer-zonke-the-free-predictions-game-that-pays-for-real/",
      },
    ],
  },
  {
    rank: 8,
    name: "OLBG",
    type: "tipster",
    relevance:
      "Long-running tipster community with public tipster records, the closest match to Puntr's proven-record idea.",
    features:
      "Free tipster competition, tipster tables, betting school, blogs, forums, bookmaker reviews.",
    pricing: "Free.",
    sports: "Over 20 sports, led by football and horse racing.",
    prizes:
      "£6,030 in cash prizes every month across over 800 prizes; £1.23 million paid out to date.",
    recentChanges: "No change seen on the competition page.",
    doesThatPuntrDoesnt:
      "Monthly cash prizes for tipsters; horse racing and 20 sports; betting school content.",
    checked: RESEARCH_CHECKED,
    sources: [
      { label: "OLBG tipster competition", url: "https://www.olbg.com/tipster-competition" },
    ],
  },
  {
    rank: 9,
    name: "Forebet",
    type: "stats-ai",
    relevance:
      "Free statistical predictions that many SA punters check before picking, including the PSL.",
    features:
      "Mathematical predictions for 1X2, over/under, BTTS, correct score, corners and cards; live predictions; trends; previews.",
    pricing: "Free; states it has no paid plans or VIP groups.",
    sports: "Football (over 850 leagues) plus basketball, tennis, rugby, cricket and more.",
    prizes: "None.",
    recentChanges: "FAQ updated April 2026; says it is adding more sports.",
    doesThatPuntrDoesnt:
      "Free model predictions for every match in hundreds of leagues; corners and cards markets.",
    checked: RESEARCH_CHECKED,
    sources: [{ label: "Forebet FAQ", url: "https://www.forebet.com/en/faq" }],
  },
  {
    rank: 10,
    name: "BetMines",
    type: "stats-ai",
    relevance:
      "Freemium stats and pick-scanner app that covers the Betway Premiership and First Division.",
    features:
      "Live and pre-match scanners, BetMines Machine predictions, trends, team stats, backtesting, VIP Telegram group.",
    pricing:
      "Free Starter tier with limits; Premium monthly, quarterly or yearly (prices shown only at checkout).",
    sports: "Football.",
    prizes: "None.",
    recentChanges: "No change seen on the pricing page.",
    doesThatPuntrDoesnt: "Live in-play scanners and strategy backtesting.",
    checked: RESEARCH_CHECKED,
    sources: [
      { label: "BetMines pricing", url: "https://betmines.com/vip/premium-pricing" },
      {
        label: "BetMines PSL page",
        url: "https://betmines.com/league/predictions-sudafrica-premier-league_806",
      },
    ],
  },
];

/** Smaller notes that didn't make the top 10 but are worth watching. */
export const WATCH_NOTES: { name: string; note: string; source: Source }[] = [
  {
    name: "bettingexpert",
    note: "Free tipster community; its site says all tipster competitions (€2,650 a month, €10,000 Tipster of the Year) are paused indefinitely after 30 June 2026.",
    source: { label: "bettingexpert about", url: "https://bettingexpert.com/about" },
  },
  {
    name: "footballpredictions.ai",
    note: "Free AI predictions with a dedicated Premier Soccer League page and apps.",
    source: {
      label: "PSL page",
      url: "https://footballpredictions.ai/football-predictions/south-africa-football-tips-and-predictions/premier-soccer-league/",
    },
  },
];

export interface PuntrSnapshot {
  pricing: string;
  sports: string;
  prizes: string;
}

export const PUNTR_SNAPSHOT: PuntrSnapshot = {
  pricing:
    "Free picks, Mini-Leagues, duels and leaderboards. Puntr Pro R99 a month; Pay-As-You-Go credits from R25.",
  sports:
    "Football in more than 10 leagues, including the Betway Premiership; rugby and basketball next on the roadmap.",
  prizes: "PuntPoints for vouchers and perks; no cash prizes.",
};

export type Edge = "puntr" | "superbru" | "even";

export interface ComparisonRow {
  area: string;
  puntr: string;
  superbru: string;
  edge: Edge;
}

export const SUPERBRU_COMPARISON: ComparisonRow[] = [
  {
    area: "Price",
    puntr: "Core game free. Pro R99 a month or PAYG credits for PUNT AI.",
    superbru: "Free. A Premium section exists, no public price.",
    edge: "even",
  },
  {
    area: "Sports",
    puntr: "Football only, more than 10 leagues.",
    superbru: "12 sports, over 80 games a year, rugby a stronghold.",
    edge: "superbru",
  },
  {
    area: "Scale and trust",
    puntr: "Launched 1 December 2026.",
    superbru: "Since 2006, over 2.9 million users, 4.8-star iOS app.",
    edge: "superbru",
  },
  {
    area: "How a pick is scored",
    puntr:
      "Real markets (1X2, BTTS, over/under 2.5, double chance) at the member's odds: units and ROI.",
    superbru: "Exact score: 3 exact, 1.5 close, 1 result.",
    edge: "puntr",
  },
  {
    area: "Public track record",
    puntr:
      "Units, ROI and every settled pick on a public profile; Tipster Support after 10 wins in a row (5 for Puntr Pro).",
    superbru: "Accuracy leaderboards per tournament.",
    edge: "puntr",
  },
  {
    area: "Friends' leagues",
    puntr:
      "Up to 10 Mini-Leagues of up to 100 members (from 19 Dec 2026), WhatsApp invite, weekly PuntPoints bonus, public PSL and Festive leagues that don't use a slot.",
    superbru: "Up to 10 pools per tournament, invite by link, open and public pools.",
    edge: "even",
  },
  {
    area: "Head-to-head",
    puntr: "Duels on a single match with a PuntPoints pot.",
    superbru: "No one-on-one duel format seen.",
    edge: "puntr",
  },
  {
    area: "Research tools",
    puntr: "PUNT AI previews, Deep Analytics, PuntPicks drafts, Betslip Builder.",
    superbru: "Editorial match previews and a weekly expert's predictions.",
    edge: "puntr",
  },
  {
    area: "Bookmaker slips",
    puntr: "Betting Slip Converter turns a slip into tracked picks.",
    superbru: "None.",
    edge: "puntr",
  },
  {
    area: "Rewards",
    puntr: "PuntPoints for vouchers and perks; no cash.",
    superbru: "Prize pools; sponsored cash jackpots in past seasons.",
    edge: "superbru",
  },
  {
    area: "Apps",
    puntr: "Installable web app (add to home screen).",
    superbru: "Native iOS and Android apps plus web.",
    edge: "superbru",
  },
  {
    area: "Local focus",
    puntr:
      "Built for South Africa: Betway Premiership first, rands, Afrikaans preview, responsible-play tools.",
    superbru: "Global product with SA roots; its PSL pool page (2023/24) was inactive.",
    edge: "puntr",
  },
];

export const PUNTR_STRENGTHS = [
  "Picks are scored at real odds in units and ROI, so a record shows skill against the market, not just guessing scores.",
  "PUNT AI research, Deep Analytics and PuntPicks sit next to the pick, where Superbru offers editorial previews.",
  "Duels and Tipster Support add one-on-one rivalry and recognition that Superbru doesn't have.",
  "The Betting Slip Converter brings in what members already bet elsewhere.",
  "South Africa first: Betway Premiership coverage, rands, local language work and responsible-play tools.",
];

export const SUPERBRU_STRENGTHS = [
  "Twenty years of trust and over 2.9 million users, so most office pools already live there.",
  "Rugby, cricket and 10 more sports, with the Springboks and URC at the centre for South Africans.",
  "Native apps with a 4.8-star rating.",
  "Exact-score scoring is simple for non-bettors, and up to 10 pools per tournament suits big groups.",
  "Sponsored cash prizes in past seasons give a reason to play every week.",
];

export const OUTPERFORM_PLAYS: { title: string; detail: string }[] = [
  {
    title: "Own the Betway Premiership",
    detail:
      "Superbru's PSL pool page is inactive. Run a season-long PSL Mini-League and weekly PSL leaderboard with PUNT AI previews for every match.",
  },
  {
    title: "Launch rugby with the Springboks and URC",
    detail:
      "Rugby is next on the roadmap and is Superbru's strongest local game. Ship URC and Test fixtures with the same units-and-ROI record.",
  },
  {
    title: "Add a simple score mode to Mini-Leagues",
    detail:
      "An optional exact-score scoring setting lets casual groups play without odds, while the public record keeps the market-based scoring.",
  },
  {
    title: "Raise Mini-League limits for office pools",
    detail:
      "Built 19 Dec 2026 (Phase 1): join 10 leagues, captain 5, 100 members a league, public leagues don't count. Announce with the office campaign on 5 Jan 2027; captain tools follow in January.",
  },
  {
    title: "Make 'bring your pool over' one tap",
    detail: "A WhatsApp-ready invite and starter league for groups moving from another predictor.",
  },
  {
    title: "Lead marketing with proof",
    detail:
      "Show the public units-and-ROI record, Duels and PUNT AI side by side with a score-guessing game, without any claim about winning money.",
  },
  {
    title: "Plan a native app wrapper",
    detail:
      "A store listing closes the app gap and puts Puntr next to Superbru in app-store searches.",
  },
];
