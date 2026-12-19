import type { NpiIssue } from "@/lib/npi-issue";

/**
 * NO PUNT INTENDED. Vol. 3, Your Betting and Prediction Year in Review (Money and mind). Scheduled for
 * Thu 31 Dec 2026, 12:00 SAST, as in the 5 Dec publication plan. Worked numbers are checked in vol-3.test.ts.
 */
export const VOL_3: NpiIssue = {
  volume: 3,
  slug: "vol-3-year-in-review",
  title: "Your Year in Review",
  subtitle:
    "How to look back on a year of predictions and betting honestly: your record, your calibration, your spending and a plan for 2027.",
  pillar: "Money and mind",
  publishedAt: "2026-12-31T12:00:00+02:00",
  byline: "The Puntr editors",
  cover: "/npi/vol-3-cover.png",
  coverAlt:
    "NO PUNT INTENDED. Vol. 3 magazine cover. The headline reads Your Year in Review, with cover lines for your record, calibration, a money check and a plan for 2027. 18+.",
  shareImage: "/npi/vol-3-share.png",
  pdfPath: "vol-3-year-in-review.pdf",
  audioUrl: null,
  seoTitle: "Your betting and prediction year in review | NO PUNT INTENDED.",
  seoDescription:
    "NO PUNT INTENDED. Vol. 3: review a year of sports predictions honestly, check your calibration and spending, and set a simple plan for 2027. 18+.",
  editorNote: [
    "The end of the year is a natural time to look back. For anyone who makes sports predictions, and especially for anyone who bets, it's worth doing properly: with numbers, not memories.",
    "Memory is kind to us. We remember the brilliant call and the late winner, and quietly forget the run of misses. This issue gives you a simple way to review your year, from how often you were right to how much you spent, and to set a plan for 2027 that keeps sport fun.",
    "There's no judgement here and no tips. A clear look at your own record is one of the most useful things a sports fan can do. You must be 18 or older to bet.",
  ],
  sections: [
    {
      id: "why-review",
      kicker: "01 · The reason",
      title: "Why your memory isn't enough",
      standfirst: "We remember wins more clearly than losses. A written record corrects that.",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-3-s1.png",
          alt: "Section card: memory remembers the wins, a record remembers everything. Review your year with numbers.",
        },
        {
          type: "p",
          text: "Ask most people how their predictions went this year and they'll tell you about the best ones. That's not dishonesty, it's how memory works. Big moments stick; ordinary misses fade. The result is that most of us think we did better than we did.",
        },
        {
          type: "p",
          text: "The fix is simple: look at a record that was written down at the time. A record made before kick-off, with the result added afterwards, can't be edited by hindsight. That's why every Puntr pick locks at kick-off and is graded on the real result.",
        },
        {
          type: "feature",
          feature: "leaderboards",
          text: "Every Puntr pick is time-stamped and graded on the real result, so your record can't be rewritten by memory.",
        },
        {
          type: "quote",
          text: "Memory remembers the wins. A record remembers everything.",
        },
      ],
    },
    {
      id: "your-numbers",
      kicker: "02 · The numbers",
      title: "Gather your year in four numbers",
      standfirst: "You don't need a spreadsheet. Four numbers tell you most of the story.",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-3-s2.png",
          alt: "Section card: your year in four numbers. Picks made, how many were right, your hit rate and the average implied chance of your picks.",
        },
        {
          type: "list",
          ordered: true,
          items: [
            "**Picks made.** How many predictions did you make?",
            "**Picks right.** How many came in?",
            "**Hit rate.** Picks right divided by picks made.",
            "**Average implied chance.** If your picks had prices, what chance did those prices suggest on average? (100 divided by the price, from Vol. 1.)",
          ],
        },
        {
          type: "p",
          text: "Here's an illustrative example. Say you made 120 picks and 54 came in. That's a hit rate of 45%. If the average price of your picks was 2.30, the average implied chance was about 43.5%. So your picks came in slightly more often than the prices suggested.",
        },
        {
          type: "table",
          caption: "An illustrative year of picks",
          head: ["Measure", "Value"],
          rows: [
            ["Picks made", "120"],
            ["Picks right", "54"],
            ["Hit rate", "45.0%"],
            ["Average price", "2.30"],
            ["Average implied chance", "43.5%"],
          ],
        },
        {
          type: "p",
          text: "Before you celebrate a result like that, read the next section. A gap of a point or two over 120 picks is well within what luck alone can produce.",
        },
      ],
    },
    {
      id: "luck-and-skill",
      kicker: "03 · Luck and skill",
      title: "How much of it was luck?",
      standfirst:
        "Over a small number of picks, luck can look exactly like skill, in both directions.",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-3-s3.png",
          alt: "Section card: over a small number of picks, luck can look like skill. Bigger samples tell you more.",
        },
        {
          type: "p",
          text: "Flip a fair coin 20 times and you'll often see runs of four or five heads. Nobody thinks the coin has got better at landing heads. Sport predictions work the same way: a good month or a bad month can be mostly luck.",
        },
        {
          type: "p",
          text: "The more picks you have, the more your record tells you. Twenty picks tell you very little. A few hundred, made the same way and recorded honestly, start to say something. That's one reason to keep making predictions on Puntr through the whole season: the record gets more meaningful with every matchweek.",
        },
        {
          type: "feature",
          feature: "duels",
          text: "Want a fair test? Take on a friend over one match and let the result settle it.",
        },
        {
          type: "callout",
          tone: "key",
          title: "Reading your record fairly",
          items: [
            "Don't judge yourself on one month, good or bad.",
            "Compare your hit rate with the implied chance of the prices you picked, not with 50%.",
            "Look for patterns: are you better in one league, or on favourites rather than long shots?",
          ],
        },
      ],
    },
    {
      id: "calibration",
      kicker: "04 · Calibration",
      title: "When you said 70%, did it happen 7 times in 10?",
      standfirst:
        "Calibration is the habit that separates careful forecasters from confident ones.",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-3-s4.png",
          alt: "Section card: calibration means things you call at 70% happen about 7 times in 10. Group your calls and check.",
        },
        {
          type: "p",
          text: "Being calibrated means your confidence matches reality. If you say a result is 70% likely, then across many such calls it should happen about 7 times in 10. Not every time, and not 5 times in 10.",
        },
        {
          type: "p",
          text: "You can check this yourself. Group your past calls by how confident you were, then count how often each group came in.",
        },
        {
          type: "table",
          caption: "An illustrative calibration check",
          head: ["You said", "Calls", "Came in", "Actual rate"],
          rows: [
            ["About 50%", "40", "19", "47.5%"],
            ["About 70%", "30", "18", "60.0%"],
            ["About 90%", "10", "7", "70.0%"],
          ],
        },
        {
          type: "p",
          text: "In this example, the 50% calls are close to right, but the 70% and 90% calls came in less often than claimed. That's a common pattern: we're most overconfident when we feel most sure. The fix is to pull strong opinions back a little.",
        },
      ],
    },
    {
      id: "money-check",
      kicker: "05 · Money check",
      title: "An honest look at what you spent",
      standfirst: "If you bet this year, add it up. If you can't, that's worth noticing too.",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-3-s5.png",
          alt: "Section card: an honest money check. Add up deposits and withdrawals, and notice the warning signs.",
        },
        {
          type: "p",
          text: "Most bookmaker accounts show your deposits and withdrawals. Add up what went in and what came out over the year. For most people who bet regularly, the result is a loss, because of the margin explained in Vol. 1. That's normal, and fine if it was money set aside for entertainment and the amount sits comfortably in your budget.",
        },
        {
          type: "callout",
          tone: "care",
          title: "Signs worth taking seriously",
          items: [
            "You spent more than you planned, more than once.",
            "You bet to win back losses, or bet with money meant for something else.",
            "You borrowed money, or hid how much you spent from people close to you.",
            "Betting made you anxious or irritable, or stopped being fun.",
            "If any of these sound familiar, call the National Responsible Gambling Programme on 0800 006 008. It's free and confidential.",
          ],
        },
      ],
    },
    {
      id: "plan-2027",
      kicker: "06 · The plan",
      title: "A simple plan for 2027",
      standfirst: "Decide the rules now, while you're calm, rather than on a matchday.",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-3-s6.png",
          alt: "Section card: a simple plan for 2027. Set a monthly budget and time limits, use deposit limits and take breaks.",
        },
        {
          type: "list",
          ordered: true,
          items: [
            "**Set a monthly budget** for betting, if you bet at all, and treat it as the cost of entertainment.",
            "**Use your bookmaker's deposit limits** so the budget is enforced, not just intended.",
            "**Set time limits** as well as money limits.",
            "**Keep predicting for free** on Puntr: you can test your reads every matchweek without spending anything.",
            "**Review every quarter** with the four numbers from this issue.",
            "**Take breaks.** You can take a break or self-exclude from [Responsible play](/responsible-play) at any time.",
          ],
        },
        {
          type: "callout",
          tone: "try",
          title: "Start 2027 with a clean record",
          items: [
            "Make your picks for the first matchweek of the year in the [Matchday Hub](/discover).",
            "Start a free [Mini-League](/leagues) with friends and keep score all season.",
            "Check your public record on your Puntr profile after each round of results.",
          ],
        },
        { type: "feature", feature: "leagues" },
      ],
    },
    {
      id: "myths",
      kicker: "07 · Myth check",
      title: "Three end-of-year myths",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-3-s7.png",
          alt: "Section card: three end-of-year myths, checked. A bad year doesn't make a good year due, and luck cuts both ways.",
        },
        {
          type: "callout",
          tone: "myth",
          title: "Myth: after a bad year, a good one is due",
          items: [
            "Each year, like each match, is its own event. Past losses don't make future wins more likely.",
          ],
        },
        {
          type: "callout",
          tone: "myth",
          title: "Myth: I'd be up if it weren't for bad luck",
          items: [
            "Luck cuts both ways. The wins that felt like skill were partly luck too. The margin, not luck, is the main reason most bettors lose over time.",
          ],
        },
        {
          type: "callout",
          tone: "myth",
          title: "Myth: a system will fix it next year",
          items: [
            "No system removes the margin built into prices. Better understanding helps you enjoy sport and judge your reads honestly; it doesn't make betting a way to make money.",
          ],
        },
      ],
    },
  ],
  quiz: [
    {
      question: "You made 80 picks and 36 came in. What's your hit rate?",
      answer: "45%. 36 divided by 80 is 0.45.",
    },
    {
      question: "Your calls at about 80% came in 6 times out of 10. What does that suggest?",
      answer:
        "You were overconfident on those calls. Pull similar opinions back a little next time.",
    },
    {
      question: "What's the most reliable way to stick to a betting budget?",
      answer:
        "Set it in advance and enforce it with your bookmaker's deposit limits, rather than deciding on matchday.",
    },
  ],
  glossary: [
    {
      term: "Hit rate",
      meaning: "The share of your picks that came in: picks right divided by picks made.",
    },
    {
      term: "Sample size",
      meaning: "How many picks a record is based on. Bigger samples tell you more.",
    },
    { term: "Variance", meaning: "The natural ups and downs of results caused by luck." },
    {
      term: "Calibration",
      meaning: "How well your stated confidence matches how often things actually happen.",
    },
    {
      term: "Deposit limit",
      meaning: "A cap you set with a bookmaker on how much you can deposit in a period.",
    },
    {
      term: "Self-exclusion",
      meaning: "Choosing to block yourself from betting or a service for a set time.",
    },
  ],
  next: {
    volume: 4,
    title: "No Such Thing as a Lock: How to Judge a Tipster",
    body: "Sample size, odds taken and why a verified, time-stamped record beats a screenshot.",
  },
};
