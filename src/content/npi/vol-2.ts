import type { NpiIssue } from "@/lib/npi-issue";

/**
 * NO PUNT INTENDED. Vol. 2, The Festive Fixture Pile-Up (Prediction craft). Scheduled for Thu 24 Dec 2026, 12:00 SAST,
 * as in the 5 Dec publication plan. General football knowledge only: no claim about a specific club, match or
 * fixture count, because the festive calendar can still change.
 */
export const VOL_2: NpiIssue = {
  volume: 2,
  slug: "vol-2-festive-fixture-pile-up",
  title: "The Festive Fixture Pile-Up",
  subtitle:
    "Rotation, tired legs and crowded calendars: how a busy December changes team selection, and how to adjust a prediction without over-reacting.",
  pillar: "Prediction craft",
  publishedAt: "2026-12-24T12:00:00+02:00",
  byline: "The Puntr editors",
  cover: "/npi/vol-2-cover.png",
  coverAlt:
    "NO PUNT INTENDED. Vol. 2 magazine cover. The headline reads The Festive Fixture Pile-Up, with cover lines for rotation, recovery, team news and a festive checklist. 18+.",
  shareImage: "/npi/vol-2-share.png",
  pdfPath: "vol-2-festive-fixture-pile-up.pdf",
  audioUrl: null,
  seoTitle: "The Festive Fixture Pile-Up | NO PUNT INTENDED.",
  seoDescription:
    "NO PUNT INTENDED. Vol. 2: how December rotation, recovery and crowded fixture lists change football matches, and how to adjust a prediction calmly. 18+.",
  editorNote: [
    "December is the busiest month on the football calendar. In England especially, matches arrive every few days, from the week before Christmas through Boxing Day and into the new year, while several other European leagues stop for a winter break.",
    "That pile-up changes the game in ways the league table doesn't show. Managers rotate, legs get heavy and travel eats into recovery. This issue is about reading those changes sensibly: noticing what matters, ignoring what doesn't, and not rewriting a whole prediction because one name is missing from a team sheet.",
    "As always, this is about understanding the game, not a tip. You must be 18 or older to bet, and you should only ever bet for fun.",
  ],
  sections: [
    {
      id: "why-december",
      kicker: "01 · The calendar",
      title: "Why December plays differently",
      standfirst:
        "More matches, less rest. The same squad has to cover far more minutes than usual.",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-2-s1.png",
          alt: "Section card: in December the gaps between matches shrink, recovery time shrinks, and squads have to cover more minutes.",
        },
        {
          type: "p",
          text: "For most of the season a team plays once a week, sometimes twice. Over the festive period the gaps can shrink to two or three days, several times in a row. A player who starts every one of those matches has very little time to recover between them.",
        },
        {
          type: "p",
          text: "Recovery after a full match takes days, not hours: muscles repair, sleep catches up and minor knocks settle. When the next kick-off comes sooner than that, clubs have two choices. Play the same players and accept some tiredness, or **rotate** and accept a drop in quality somewhere.",
        },
        {
          type: "callout",
          tone: "key",
          title: "Three things that change in a crowded month",
          items: [
            "Starting line-ups change more often, so the team you rated last week may not be the team that plays.",
            "Travel and kick-off times matter more when the gap between games is short.",
            "Squad depth, how good the players outside the usual eleven are, suddenly counts.",
          ],
        },
      ],
    },
    {
      id: "rotation",
      kicker: "02 · Team selection",
      title: "Reading rotation",
      standfirst:
        "Not every change is a weaker team. The question is who comes in, not only who goes out.",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-2-s2.png",
          alt: "Section card: when reading rotation, ask who comes in, which position changes and how often this manager rotates.",
        },
        {
          type: "p",
          text: "Rotation is a manager resting some regular starters and bringing in others. It's normal in a busy month, and it isn't always a sign that a team cares less about a match. Big squads are built for exactly this.",
        },
        { type: "h3", text: "Four questions to ask about a changed line-up" },
        {
          type: "feature",
          feature: "matchday",
          text: "Line-ups usually drop about an hour before kick-off. Check them, then lock your pick in the Matchday Hub.",
        },
        {
          type: "list",
          ordered: true,
          items: [
            "**Who comes in?** A rested star replaced by an experienced international is very different from a rested star replaced by a debutant.",
            "**Which position?** Changes in central defence or goalkeeper often matter more than a swap on the wing, because those players work as a unit.",
            "**How many at once?** One or two changes keep a team's shape. Six or seven can leave players who rarely play together.",
            "**What does this manager usually do?** Some coaches rotate a lot every December, others barely change. Past habits are a better guide than guesses.",
          ],
        },
        {
          type: "p",
          text: "Official line-ups are usually published about an hour before kick-off. Until then, team news from press conferences and club channels is the best information there is. Treat rumours on social media as rumours.",
        },
      ],
    },
    {
      id: "tired-legs",
      kicker: "03 · Fatigue",
      title: "Tired legs and what they do to a match",
      standfirst:
        "Fatigue is real, but it's hard to measure from the outside. Use it as a reason for caution, not certainty.",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-2-s3.png",
          alt: "Section card: fatigue is real but hard to measure from outside. Look at minutes played, travel and the gap since the last match.",
        },
        {
          type: "p",
          text: "Tired teams can press less, recover the ball more slowly and leave more space late in matches. That's the theory, and coaches talk about it every December. The difficulty is that from the outside you can't see how tired a squad really is.",
        },
        {
          type: "p",
          text: "What you can see is the evidence around it: how many minutes key players have played recently, how far a team travelled, and how many days have passed since its last match. A side playing its third match in a week, away from home, after a long trip, has a harder job than its opponents with an extra day of rest.",
        },
        {
          type: "quote",
          text: "Fatigue is a reason to lower your confidence, not a reason to flip your prediction.",
        },
        {
          type: "callout",
          tone: "key",
          title: "What to check before a festive match",
          items: [
            "Days since each team's last match.",
            "Minutes played by the key players over the last week.",
            "Travel: a long away trip on a short turnaround adds to the load.",
            "Injuries already known before the festive run started.",
          ],
        },
      ],
    },
    {
      id: "dont-overreact",
      kicker: "04 · The big idea",
      title: "Adjust, don't over-react",
      standfirst:
        "One missing player rarely turns a likely win into a likely loss. Prices already move with team news.",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-2-s4.png",
          alt: "Section card: adjust, don't over-react. One missing player rarely flips a match, and prices already move with team news.",
        },
        {
          type: "p",
          text: "It's tempting to see a star's name missing and decide everything has changed. Usually it hasn't. A strong team without one key player is still a strong team. The sensible move is to nudge your view, not throw it away.",
        },
        {
          type: "p",
          text: "Remember the idea from Vol. 1: a price is a chance in disguise. When team news breaks, prices move to reflect it. If a favourite's price drifts from 1.80 (55.6%) to 2.00 (50%) after a big name is rested, the market has already done the adjusting. Your job is to decide whether that move is about right, too much or too little.",
        },
        {
          type: "table",
          caption: "An illustrative example: how a price drift changes the implied chance",
          head: ["Price", "Implied chance", "What changed"],
          rows: [
            ["1.80", "55.6%", "Before team news"],
            ["2.00", "50.0%", "Star striker rested"],
            ["2.20", "45.5%", "Five changes announced"],
          ],
        },
        {
          type: "callout",
          tone: "try",
          title: "A simple habit for December",
          items: [
            "Write down your chance for each result before team news.",
            "When line-ups come out, move it by a few points, not by half.",
            "After the match, check whether your first view or your adjusted view was closer.",
          ],
        },
      ],
    },
    {
      id: "festive-checklist",
      kicker: "05 · Matchday",
      title: "A festive checklist",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-2-s5.png",
          alt: "Section card: a festive checklist. Check the gap since the last match, the line-up, travel, and keep your own record.",
        },
        {
          type: "list",
          ordered: true,
          items: [
            "**Check the gap.** How many days since each team last played?",
            "**Wait for the line-up** if you can. It's the single biggest piece of new information.",
            "**Look at who comes in,** not only who's rested.",
            "**Mind the travel** on short turnarounds.",
            "**Lower your confidence** in a chaotic month rather than making bold calls.",
            "**Keep a record.** December is a great month to learn how good your reads are, because there are so many matches.",
          ],
        },
        {
          type: "feature",
          feature: "leagues",
          text: "Festive fixtures come thick and fast. Start a free league with your mates and keep score right through the holidays.",
        },
        {
          type: "p",
          text: "On Puntr you can make picks on festive fixtures in the [Matchday Hub](/discover). Picks lock at kick-off and are graded on the real result, so your record is honest. Start or join a free [Mini-League](/leagues) and see who reads the festive chaos best.",
        },
      ],
    },
    {
      id: "myths",
      kicker: "06 · Myth check",
      title: "Three festive myths",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-2-s6.png",
          alt: "Section card: three festive myths, checked. Rotation isn't surrender, December isn't pure chaos and form doesn't reset at Christmas.",
        },
        {
          type: "callout",
          tone: "myth",
          title: "Myth: a rotated team has given up",
          items: [
            "Rotation is usually planning, not surrender. Squads are built to cover a busy month.",
          ],
        },
        {
          type: "callout",
          tone: "myth",
          title: "Myth: December is pure chaos, so anything goes",
          items: [
            "Busy months add some uncertainty, but stronger teams still tend to win more often than weaker ones. Chaos is a reason for humility, not for wild guesses.",
          ],
        },
        {
          type: "callout",
          tone: "myth",
          title: "Myth: the festive run is a chance to win back losses",
          items: [
            "More matches mean more chances to lose money too. If you bet, keep the same budget you'd keep in any other month, and never chase losses.",
          ],
        },
      ],
    },
    {
      id: "keep-it-fun",
      kicker: "07 · Money and mind",
      title: "Keep the festive season fun",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-2-s7.png",
          alt: "Section card: keep the festive season fun. Set a budget, take breaks and call 0800 006 008 if betting stops being fun.",
        },
        {
          type: "p",
          text: "December brings bonuses, holidays and more free time, and more matches than any other month. That's a mix worth being careful with. Decide in advance how much time and money you'll spend on sport, and stick to it.",
        },
        {
          type: "callout",
          tone: "care",
          title: "Before the festive run",
          items: [
            "Set a monthly budget before payday, not after.",
            "Take breaks. You can take a break or self-exclude from [Responsible play](/responsible-play) at any time.",
            "If betting stops being fun, call the National Responsible Gambling Programme on 0800 006 008. It's free and confidential. 18+ only.",
          ],
        },
        { type: "feature", feature: "responsiblePlay" },
      ],
    },
  ],
  quiz: [
    {
      question:
        "A manager makes six changes for a match two days after the last one. What's the most useful question to ask first?",
      answer:
        "Who comes in, and in which positions. The quality of the replacements matters more than the number of changes.",
    },
    {
      question:
        "A favourite drifts from 1.80 to 2.00 after team news. What happened to its implied chance?",
      answer: "It fell from about 55.6% to 50%. The market has already adjusted for the news.",
    },
    {
      question: "Is December a good month to bet more to make up for losses?",
      answer:
        "No. More matches mean more chances to lose too. Keep the same budget and never chase losses.",
    },
  ],
  glossary: [
    {
      term: "Fixture congestion",
      meaning: "Several matches in a short time, with little rest between them.",
    },
    { term: "Rotation", meaning: "Resting regular starters and bringing in other squad players." },
    { term: "Squad depth", meaning: "How good the players outside the usual starting eleven are." },
    {
      term: "Team news",
      meaning: "Information about injuries, suspensions and likely line-ups before a match.",
    },
    {
      term: "Line-up",
      meaning:
        "The starting eleven and substitutes, usually published about an hour before kick-off.",
    },
    {
      term: "Price drift",
      meaning: "When a price gets longer, meaning the implied chance has gone down.",
    },
  ],
  next: {
    volume: 3,
    title: "Your Betting and Prediction Year in Review",
    body: "How to look back on your year honestly: your record, your calibration, your spending and a plan for 2027.",
  },
};
